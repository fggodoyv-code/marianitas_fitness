begin;

create table if not exists public.registros_entrenamiento (
  usuario uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rutina integer not null references public.rutinas_publicadas(numero) on delete cascade,
  fecha date not null,
  ejercicio text not null check (char_length(ejercicio) between 1 and 350),
  series integer not null check (series > 0),
  repeticiones integer not null check (repeticiones > 0),
  peso_kg numeric(8,2) not null check (peso_kg >= 0),
  primary key (usuario, rutina, fecha, ejercicio)
);

-- El número 0 identifica los registros agrupados del formato anterior.
alter table public.registros_entrenamiento
  add column if not exists numero_serie integer not null default 0
  check (numero_serie >= 0 and (numero_serie = 0 or series = 1));

alter table public.registros_entrenamiento
  drop constraint registros_entrenamiento_pkey,
  add primary key (usuario, rutina, fecha, ejercicio, numero_serie);

alter table public.registros_entrenamiento enable row level security;
alter table public.registros_entrenamiento
  add column if not exists carga_indicada text
  check (carga_indicada in ('Liviano', 'Cómodo', 'Cómodo pesado', 'Pesado'));
-- Cada serie se mide en repeticiones o en segundos, nunca en ambas.
alter table public.registros_entrenamiento
  add column if not exists segundos integer check (segundos between 1 and 86400),
  alter column repeticiones drop not null,
  drop constraint if exists registros_entrenamiento_medida_check,
  add constraint registros_entrenamiento_medida_check check (num_nonnulls(repeticiones, segundos) = 1);
revoke all on public.registros_entrenamiento from anon, authenticated;
grant select, insert, update, delete on public.registros_entrenamiento to authenticated;

drop policy if exists "Gestionar registros de entrenamiento propios" on public.registros_entrenamiento;
create policy "Gestionar registros de entrenamiento propios" on public.registros_entrenamiento
  for all to authenticated
  using (
    usuario = (select auth.uid()) and exists (
      select 1 from public.rutinas_publicadas as publicada
      where publicada.numero = rutina and publicada.correo = lower((select auth.jwt() ->> 'email'))
    )
  )
  with check (
    usuario = (select auth.uid()) and fecha <= (now() at time zone 'America/Santiago')::date
    and exists (
      select 1 from public.rutinas_publicadas as publicada
      where publicada.numero = rutina and publicada.correo = lower((select auth.jwt() ->> 'email'))
    )
  );

drop policy if exists "Administradores consultan seguimiento" on public.registros_entrenamiento;
create policy "Administradores consultan seguimiento" on public.registros_entrenamiento
  for select to authenticated using ((select public.es_admin_marianitas()));

commit;
