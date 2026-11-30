begin;

create table if not exists public.administradores_marianitas (
  usuario uuid primary key references auth.users(id) on delete cascade
);
alter table public.administradores_marianitas enable row level security;
revoke all on public.administradores_marianitas from anon, authenticated;
grant select on public.administradores_marianitas to authenticated;
drop policy if exists "Ver rol propio" on public.administradores_marianitas;
create policy "Ver rol propio" on public.administradores_marianitas
  for select to authenticated using (usuario = (select auth.uid()));

create or replace function public.es_admin_marianitas()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.administradores_marianitas where usuario = (select auth.uid())
  );
$$;
revoke all on function public.es_admin_marianitas() from public, anon;
grant execute on function public.es_admin_marianitas() to authenticated;

create table if not exists public.rutinas_publicadas (
  numero integer generated always as identity (start with 1001) primary key,
  origen uuid not null unique,
  correo text not null check (correo = lower(trim(correo)) and position('@' in correo) > 1),
  nombre text not null,
  semana jsonb not null check (jsonb_typeof(semana) = 'object'),
  actualizado timestamptz not null default now()
);
alter table public.rutinas_publicadas enable row level security;
revoke all on public.rutinas_publicadas from anon, authenticated;
grant select, insert, update, delete on public.rutinas_publicadas to authenticated;
grant usage on sequence public.rutinas_publicadas_numero_seq to authenticated;

drop policy if exists "Administrar rutinas publicadas" on public.rutinas_publicadas;
create policy "Administrar rutinas publicadas" on public.rutinas_publicadas
  for all to authenticated using ((select public.es_admin_marianitas()))
  with check ((select public.es_admin_marianitas()));
drop policy if exists "Leer solo rutina propia" on public.rutinas_publicadas;
create policy "Leer solo rutina propia" on public.rutinas_publicadas
  for select to authenticated using (correo = lower((select auth.jwt() ->> 'email')));

insert into storage.buckets (id, name, public)
values ('rutinas-marianitas', 'rutinas-marianitas', false)
on conflict (id) do update set public = false;

drop policy if exists "Gestionar material de rutinas" on storage.objects;
create policy "Gestionar material de rutinas" on storage.objects
  for all to authenticated
  using (bucket_id = 'rutinas-marianitas' and (select public.es_admin_marianitas()))
  with check (bucket_id = 'rutinas-marianitas' and (select public.es_admin_marianitas()));

drop policy if exists "Leer material de la propia rutina" on storage.objects;
create policy "Leer material de la propia rutina" on storage.objects
  for select to authenticated using (
    bucket_id = 'rutinas-marianitas' and exists (
      select 1 from public.rutinas_publicadas as rutina
      where rutina.origen::text = (storage.foldername(name))[1]
        and rutina.correo = lower((select auth.jwt() ->> 'email'))
        and exists (
          select 1 from jsonb_path_query(rutina.semana, '$.*[*].archivo.ruta') as archivo(ruta)
          where archivo.ruta #>> '{}' = storage.objects.name
        )
    )
  );

insert into public.administradores_marianitas (usuario)
select id from auth.users where lower(email) = 'marianitasfitness@gmail.com'
on conflict (usuario) do nothing;

commit;
