-- Photo storage for Шежіре. Run once in the SQL editor of the Supabase project, then set
-- VITE_PHOTOS_BUCKET=horse-photos for the web app.
--
-- The bucket is public: anyone who has a photo's link can open it (the app shows public horses
-- to other users). Writing is limited to the owner's own folder, {user id}/{horse id}/{time}.jpg.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('horse-photos', 'horse-photos', true, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

-- The app re-sends an upload that was interrupted (upsert), which needs select, insert and update.
drop policy if exists "horse photos: read own" on storage.objects;
create policy "horse photos: read own" on storage.objects for select to authenticated
  using (bucket_id = 'horse-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "horse photos: add own" on storage.objects;
create policy "horse photos: add own" on storage.objects for insert to authenticated
  with check (bucket_id = 'horse-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "horse photos: replace own" on storage.objects;
create policy "horse photos: replace own" on storage.objects for update to authenticated
  using (bucket_id = 'horse-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'horse-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "horse photos: delete own" on storage.objects;
create policy "horse photos: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'horse-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
