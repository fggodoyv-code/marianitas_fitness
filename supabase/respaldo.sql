-- Copia de los datos de trabajo del panel. Requiere rutinas.sql.
-- Las fotos y videos del catálogo usan la carpeta catalogo/ del bucket rutinas-marianitas.
begin;

create table if not exists public.respaldo_panel (
  clave text primary key check (clave in ('clientes', 'ejercicios', 'mensajes')),
  contenido text not null check (
    char_length(contenido) <= 6000000 and jsonb_typeof(contenido::jsonb) in ('array', 'object')
  ),
  version bigint not null default 1 check (version > 0),
  actualizado timestamptz not null default now()
);

alter table public.respaldo_panel enable row level security;
revoke all on public.respaldo_panel from public, anon, authenticated;
grant select, insert, update on public.respaldo_panel to authenticated;

drop policy if exists "Administración gestiona el respaldo" on public.respaldo_panel;
create policy "Administración gestiona el respaldo" on public.respaldo_panel
  for all to authenticated
  using ((select public.es_admin_marianitas()))
  with check ((select public.es_admin_marianitas()));

commit;
