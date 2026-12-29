-- Cierre de cada entrenamiento: duración y esfuerzo. Requiere rutinas.sql.
begin;

create table if not exists public.sesiones_entrenamiento (
  id uuid primary key,
  usuario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rutina integer not null references public.rutinas_publicadas(numero) on delete cascade,
  fecha date not null,
  dia text not null check (dia in ('lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo')),
  inicio timestamptz not null,
  duracion_min integer not null check (duracion_min between 1 and 600),
  esfuerzo smallint not null check (esfuerzo between 1 and 10),
  nota text check (char_length(nota) <= 500),
  creada timestamptz not null default now()
);

create index if not exists sesiones_entrenamiento_usuario_fecha on public.sesiones_entrenamiento (usuario, fecha);
create index if not exists sesiones_entrenamiento_rutina on public.sesiones_entrenamiento (rutina);

alter table public.sesiones_entrenamiento enable row level security;
revoke all on public.sesiones_entrenamiento from public, anon, authenticated;
grant select, insert, delete on public.sesiones_entrenamiento to authenticated;

drop policy if exists "Gestionar sesiones propias" on public.sesiones_entrenamiento;
create policy "Gestionar sesiones propias" on public.sesiones_entrenamiento
  for all to authenticated
  using (usuario = (select auth.uid()))
  with check (
    usuario = (select auth.uid()) and fecha <= (now() at time zone 'America/Santiago')::date
    and exists (
      select 1 from public.rutinas_publicadas as publicada
      where publicada.numero = rutina and publicada.correo = lower((select auth.jwt() ->> 'email'))
    )
  );

drop policy if exists "Administración consulta sesiones" on public.sesiones_entrenamiento;
create policy "Administración consulta sesiones" on public.sesiones_entrenamiento
  for select to authenticated using ((select public.es_admin_marianitas()));

commit;
