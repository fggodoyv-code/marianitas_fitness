begin;

create table if not exists public.mensajes_entrenadora (
  id uuid primary key,
  orden bigint generated always as identity unique,
  cliente uuid not null references auth.users(id) on delete cascade,
  de_entrenadora boolean not null,
  leido boolean not null default false,
  texto text not null check (char_length(trim(texto)) between 1 and 2000),
  enviado timestamptz not null default now()
);
alter table public.mensajes_entrenadora
  add column if not exists rutina_numero integer,
  add column if not exists rutina_titulo text,
  alter column enviado set default statement_timestamp();

create index if not exists mensajes_entrenadora_cliente_fecha
  on public.mensajes_entrenadora (cliente, orden);

create table if not exists public.cierres_chat_marianita (
  cliente uuid not null references auth.users(id) on delete cascade,
  ultimo_orden bigint not null check (ultimo_orden > 0),
  primary key (cliente, ultimo_orden)
);
alter table public.cierres_chat_marianita
  add column if not exists cerrado_en timestamptz;
alter table public.cierres_chat_marianita
  alter column cerrado_en set default statement_timestamp(),
  drop constraint if exists cierres_chat_marianita_pkey,
  add primary key (cliente, ultimo_orden);
alter table public.cierres_chat_marianita enable row level security;
revoke all on public.cierres_chat_marianita from public, anon, authenticated;

alter table public.mensajes_entrenadora enable row level security;
revoke all on public.mensajes_entrenadora from public, anon, authenticated;
grant select on public.mensajes_entrenadora to authenticated;
grant insert (id, cliente, de_entrenadora, texto, rutina_numero) on public.mensajes_entrenadora to authenticated;
grant update (leido) on public.mensajes_entrenadora to authenticated;
grant usage on sequence public.mensajes_entrenadora_orden_seq to authenticated;

create or replace function public.validar_rutina_del_mensaje()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.rutina_numero is null then
    return new;
  end if;

  select coalesce(nullif(trim(r.semana #>> '{_plan,titulo}'), ''), 'Rutina semanal')
  into new.rutina_titulo
  from public.rutinas_publicadas as r
  where r.numero = new.rutina_numero
    and r.correo = lower(auth.jwt() ->> 'email')
    and new.cliente = auth.uid()
    and not new.de_entrenadora;

  if not found then
    raise exception using errcode = 'PT422', message = 'La rutina seleccionada no está disponible para esta cuenta.';
  end if;
  return new;
end;
$$;
revoke all on function public.validar_rutina_del_mensaje() from public, anon, authenticated;
drop trigger if exists validar_rutina_del_mensaje on public.mensajes_entrenadora;
create trigger validar_rutina_del_mensaje
  before insert on public.mensajes_entrenadora
  for each row execute function public.validar_rutina_del_mensaje();

create or replace function public.estado_chat_activo(cliente_id uuid)
returns table (primer_orden bigint, vence_en timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  ultima_actividad timestamptz;
  ultimo_de_marianita boolean;
  ultimo_cierre bigint;
begin
  if cliente_id is null or not coalesce(
    cliente_id = auth.uid() or public.es_admin_marianitas(), false
  ) then
    return;
  end if;

  ultimo_cierre := coalesce((
    select max(c.ultimo_orden) from public.cierres_chat_marianita as c where c.cliente = cliente_id
  ), 0);

  select m.enviado, m.de_entrenadora into ultima_actividad, ultimo_de_marianita
  from public.mensajes_entrenadora as m
  where m.cliente = cliente_id and m.orden > ultimo_cierre
  order by m.orden desc
  limit 1;

  if ultima_actividad is not null and (
    not ultimo_de_marianita or ultima_actividad + interval '24 hours' > statement_timestamp()
  ) then
    return query
    select max(h.orden), case when ultimo_de_marianita then ultima_actividad + interval '24 hours' end
    from (
      select
        m.orden,
        m.enviado,
        lag(m.enviado) over cronologia as anterior,
        lag(m.de_entrenadora) over cronologia as anterior_de_marianita
      from public.mensajes_entrenadora as m
      where m.cliente = cliente_id and m.orden > ultimo_cierre
      window cronologia as (order by m.orden)
    ) as h
    where h.anterior is null
      or (h.anterior_de_marianita and h.enviado - h.anterior >= interval '24 hours');
  end if;
end;
$$;
revoke all on function public.estado_chat_activo(uuid) from public, anon, authenticated;
grant execute on function public.estado_chat_activo(uuid) to authenticated;

create or replace function public.cerrar_chat_propio(hasta_orden bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  cliente_id uuid := auth.uid();
begin
  if cliente_id is null or hasta_orden is null or not exists (
    select 1 from public.estado_chat_activo(cliente_id)
  ) then
    return false;
  end if;

  insert into public.cierres_chat_marianita (cliente, ultimo_orden)
  select cliente_id, hasta_orden
  where hasta_orden = (
    select m.orden from public.mensajes_entrenadora as m
    where m.cliente = cliente_id
    order by m.orden desc
    limit 1
  )
  on conflict (cliente, ultimo_orden) do nothing;
  return found;
end;
$$;
revoke all on function public.cerrar_chat_propio(bigint) from public, anon, authenticated;
grant execute on function public.cerrar_chat_propio(bigint) to authenticated;

drop policy if exists "Leer conversación propia o administrar" on public.mensajes_entrenadora;
create policy "Leer conversación propia o administrar" on public.mensajes_entrenadora
  for select to authenticated
  using (
    (select public.es_admin_marianitas())
    or (
      cliente = (select auth.uid())
      and orden >= (select primer_orden from public.estado_chat_activo(auth.uid()))
    )
  );

create or replace function public.listar_mensajes_chat(
  cliente_id uuid, archivados boolean, antes_de bigint, cantidad integer
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with activo as materialized (
    select * from public.estado_chat_activo(cliente_id)
  ), pagina as (
    select m.id, m.orden, m.de_entrenadora, m.leido, m.texto, m.enviado, m.rutina_numero, m.rutina_titulo
    from public.mensajes_entrenadora as m
    where m.cliente = cliente_id
      and (cliente_id = (select auth.uid()) or (select public.es_admin_marianitas()))
      and (antes_de is null or m.orden < antes_de)
      and case when archivados then
        coalesce(m.orden < (select primer_orden from activo), true)
      else
        m.orden >= (select primer_orden from activo)
      end
    order by m.orden desc
    limit greatest(1, least(coalesce(cantidad, 51), 101))
  )
  select jsonb_build_object(
    'mensajes', coalesce((select jsonb_agg(to_jsonb(p) order by p.orden desc) from pagina as p), '[]'::jsonb),
    'primer_orden_activo', (select primer_orden from activo),
    'milisegundos_restantes', (
      select floor(extract(epoch from (vence_en - statement_timestamp())) * 1000)
      from activo
    )
  );
$$;
revoke all on function public.listar_mensajes_chat(uuid, boolean, bigint, integer) from public, anon, authenticated;
grant execute on function public.listar_mensajes_chat(uuid, boolean, bigint, integer) to authenticated;

create or replace function public.rangos_chat_cerrado(cliente_id uuid)
returns table (inicio_orden bigint, fin_orden bigint, cerrado_en timestamptz, cantidad_mensajes bigint)
language sql
stable
set search_path = ''
as $$
  with cronologia as (
    select m.orden, m.enviado, m.de_entrenadora, c.ultimo_orden is not null as cierre_manual, c.cerrado_en,
      lag(m.enviado) over orden_chat as anterior,
      lag(m.de_entrenadora) over orden_chat as anterior_de_marianita,
      lag(c.ultimo_orden is not null) over orden_chat as anterior_cerrado
    from public.mensajes_entrenadora as m
    left join public.cierres_chat_marianita as c on c.cliente = m.cliente and c.ultimo_orden = m.orden
    where m.cliente = cliente_id
      and (cliente_id = (select auth.uid()) or (select public.es_admin_marianitas()))
    window orden_chat as (order by m.orden)
  ), grupos as (
    select orden, max(case when anterior is null or anterior_cerrado
      or (anterior_de_marianita and enviado - anterior >= interval '24 hours') then orden end)
      over (order by orden) as primero
    from cronologia
  ), resumen as (
    select primero, max(orden) as ultimo, count(*) as total
    from grupos group by primero
  ), activo as (
    select primer_orden from public.estado_chat_activo(cliente_id)
  )
  select r.primero, r.ultimo,
    case when fin.cierre_manual then fin.cerrado_en else fin.enviado + interval '24 hours' end,
    r.total
  from resumen as r
  join cronologia as fin on fin.orden = r.ultimo
  where coalesce(r.ultimo < (select primer_orden from activo), true);
$$;
revoke all on function public.rangos_chat_cerrado(uuid) from public, anon, authenticated;

create or replace function public.listar_chats_cerrados(cliente_id uuid, antes_de bigint, cantidad integer)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(p) order by p.inicio_orden desc), '[]'::jsonb)
  from (
    select * from public.rangos_chat_cerrado(cliente_id) as r
    where antes_de is null or r.inicio_orden < antes_de
    order by r.inicio_orden desc
    limit greatest(1, least(coalesce(cantidad, 51), 101))
  ) as p;
$$;
revoke all on function public.listar_chats_cerrados(uuid, bigint, integer) from public, anon, authenticated;
grant execute on function public.listar_chats_cerrados(uuid, bigint, integer) to authenticated;

create or replace function public.leer_chat_cerrado(
  cliente_id uuid, inicio_chat bigint, antes_de bigint, cantidad integer
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(p) order by p.orden desc), '[]'::jsonb)
  from (
    select m.id, m.orden, m.de_entrenadora, m.leido, m.texto, m.enviado, m.rutina_numero, m.rutina_titulo
    from public.rangos_chat_cerrado(cliente_id) as r
    join public.mensajes_entrenadora as m on m.cliente = cliente_id and m.orden between r.inicio_orden and r.fin_orden
    where r.inicio_orden = inicio_chat and (antes_de is null or m.orden < antes_de)
    order by m.orden desc
    limit greatest(1, least(coalesce(cantidad, 51), 101))
  ) as p;
$$;
revoke all on function public.leer_chat_cerrado(uuid, bigint, bigint, integer) from public, anon, authenticated;
grant execute on function public.leer_chat_cerrado(uuid, bigint, bigint, integer) to authenticated;

drop policy if exists "Enviar mensaje según el rol" on public.mensajes_entrenadora;
create policy "Enviar mensaje según el rol" on public.mensajes_entrenadora
  for insert to authenticated with check (
    (de_entrenadora and (select public.es_admin_marianitas()))
    or (not de_entrenadora and cliente = (select auth.uid()))
  );

drop policy if exists "Marcar como leído solo al recibir" on public.mensajes_entrenadora;
create policy "Marcar como leído solo al recibir" on public.mensajes_entrenadora
  for update to authenticated
  using (
    (de_entrenadora and cliente = (select auth.uid()))
    or (not de_entrenadora and (select public.es_admin_marianitas()))
  )
  with check (
    leido and (
      (de_entrenadora and cliente = (select auth.uid()))
      or (not de_entrenadora and (select public.es_admin_marianitas()))
    )
  );

create or replace function public.buscar_cuenta_para_chat(correo text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from auth.users
  where (select public.es_admin_marianitas())
    and lower(email) = lower(trim(correo))
    and email_confirmed_at is not null
  limit 1;
$$;
revoke all on function public.buscar_cuenta_para_chat(text) from public, anon, authenticated;
grant execute on function public.buscar_cuenta_para_chat(text) to authenticated;

create or replace function public.correos_con_chat_pendiente()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(u.email)
  from (
    select distinct on (m.cliente) m.cliente, m.de_entrenadora, m.orden
    from public.mensajes_entrenadora as m
    where (select public.es_admin_marianitas())
    order by m.cliente, m.orden desc
  ) as ultimo
  join auth.users as u on u.id = ultimo.cliente
  where not ultimo.de_entrenadora and not exists (
    select 1 from public.cierres_chat_marianita as cierre
    where cierre.cliente = ultimo.cliente and cierre.ultimo_orden >= ultimo.orden
  );
$$;
revoke all on function public.correos_con_chat_pendiente() from public, anon, authenticated;
grant execute on function public.correos_con_chat_pendiente() to authenticated;

commit;
