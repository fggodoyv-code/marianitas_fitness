-- Pulso opcional de cada entrenamiento. Requiere sesiones.sql.
begin;

-- Hora en que terminó cada serie, para compararla con el pulso.
alter table public.sesiones_entrenamiento
  add column if not exists marcas jsonb check (jsonb_typeof(marcas) = 'array' and octet_length(marcas::text) <= 60000);

create table if not exists public.pulso_sesiones (
  sesion uuid primary key references public.sesiones_entrenamiento(id) on delete cascade,
  usuario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fuente text not null check (fuente in ('archivo', 'garmin')),
  inicio timestamptz not null,
  duracion_s integer not null check (duracion_s between 60 and 86400),
  pulso_medio smallint not null check (pulso_medio between 30 and 240),
  pulso_max smallint not null check (pulso_max between 30 and 240),
  pulso_referencia smallint not null check (pulso_referencia between 120 and 230),
  zonas integer[] not null check (cardinality(zonas) = 6),
  curva jsonb not null check (jsonb_typeof(curva) = 'object' and octet_length(curva::text) <= 60000),
  actualizado timestamptz not null default now()
);

create index if not exists pulso_sesiones_usuario on public.pulso_sesiones (usuario);

alter table public.pulso_sesiones enable row level security;
revoke all on public.pulso_sesiones from public, anon, authenticated;
grant select, insert, update, delete on public.pulso_sesiones to authenticated;

drop policy if exists "Gestionar pulso propio" on public.pulso_sesiones;
create policy "Gestionar pulso propio" on public.pulso_sesiones
  for all to authenticated
  using (usuario = (select auth.uid()))
  with check (
    usuario = (select auth.uid()) and exists (
      select 1 from public.sesiones_entrenamiento as propia
      where propia.id = sesion and propia.usuario = (select auth.uid())
    )
  );

drop policy if exists "Administración consulta pulso" on public.pulso_sesiones;
create policy "Administración consulta pulso" on public.pulso_sesiones
  for select to authenticated using ((select public.es_admin_marianitas()));

commit;
