begin;

create table if not exists public.solicitudes_rutina (
  id uuid primary key,
  creada timestamptz not null default now(),
  ficha jsonb not null check (
    jsonb_typeof(ficha) = 'object'
    and octet_length(ficha::text) <= 20000
    and coalesce(ficha->>'nombres', '') <> ''
    and coalesce(ficha->>'objetivos', '') <> ''
    and coalesce(ficha->>'correo', '') ~ '^[^[:space:]@]+@[^[:space:]@]+$'
  )
);

alter table public.solicitudes_rutina enable row level security;
revoke all on public.solicitudes_rutina from public, anon, authenticated;
grant insert (id, ficha) on public.solicitudes_rutina to anon, authenticated;
grant select, delete on public.solicitudes_rutina to authenticated;

drop policy if exists "Enviar solicitud" on public.solicitudes_rutina;
create policy "Enviar solicitud" on public.solicitudes_rutina
  for insert to anon, authenticated with check (true);

drop policy if exists "Administración lee solicitudes" on public.solicitudes_rutina;
create policy "Administración lee solicitudes" on public.solicitudes_rutina
  for select to authenticated using ((select public.es_admin_marianitas()));

drop policy if exists "Administración borra solicitudes" on public.solicitudes_rutina;
create policy "Administración borra solicitudes" on public.solicitudes_rutina
  for delete to authenticated using ((select public.es_admin_marianitas()));

commit;
