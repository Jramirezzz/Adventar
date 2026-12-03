-- MODO SIN AUTENTICACION: todo visitante puede leer y modificar el calendario.
-- Esto es intencional para este sitio personal. No aplicar si el calendario
-- contiene información o archivos que deban permanecer privados.

grant select, insert, update, delete on table public.calendar_config to anon, authenticated;
grant select, insert, update, delete on table public.calendar_days to anon, authenticated;

drop policy if exists calendar_config_public_access on public.calendar_config;
create policy calendar_config_public_access on public.calendar_config
  for all to anon, authenticated using (true) with check (true);

drop policy if exists calendar_days_public_access on public.calendar_days;
create policy calendar_days_public_access on public.calendar_days
  for all to anon, authenticated using (true) with check (true);

update storage.buckets
set public = true
where id = 'advent-media';

grant select, insert, update, delete on table storage.objects to anon, authenticated;

drop policy if exists advent_media_public_read on storage.objects;
create policy advent_media_public_read on storage.objects
  for select to anon, authenticated using (bucket_id = 'advent-media');

drop policy if exists advent_media_public_insert on storage.objects;
create policy advent_media_public_insert on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'advent-media');

drop policy if exists advent_media_public_update on storage.objects;
create policy advent_media_public_update on storage.objects
  for update to anon, authenticated using (bucket_id = 'advent-media') with check (bucket_id = 'advent-media');

drop policy if exists advent_media_public_delete on storage.objects;
create policy advent_media_public_delete on storage.objects
  for delete to anon, authenticated using (bucket_id = 'advent-media');
