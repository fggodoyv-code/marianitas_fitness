begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('perfiles-marianitas', 'perfiles-marianitas', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Gestionar foto de perfil propia" on storage.objects;
create policy "Gestionar foto de perfil propia" on storage.objects
  for all to authenticated
  using (bucket_id = 'perfiles-marianitas' and name = (select auth.uid())::text || '/avatar')
  with check (bucket_id = 'perfiles-marianitas' and name = (select auth.uid())::text || '/avatar');

commit;
