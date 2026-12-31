-- ColeFonts V12: apply after V11; no font rows, admin memberships,
-- original files, prices, or publish flags are deleted or reset.
begin;
-- Never expose original paid fonts or legacy unwatermarked covers via public object URLs.
update storage.buckets set public=false where id in ('font-files','font-covers');
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('font-previews-v4','font-previews-v4',false,5242880,array['image/png'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

-- Admins may manage new preview objects. The existing admin asset policy still
-- covers the private legacy bucket and original font files.
drop policy if exists "ColeFonts admin protected previews" on storage.objects;
create policy "ColeFonts admin protected previews" on storage.objects for all to authenticated
using (bucket_id='font-previews-v4' and public.is_colefonts_admin())
with check (bucket_id='font-previews-v4' and public.is_colefonts_admin() and name like 'v4/%');

-- Only published, visible, version-4 raster preview assets get public signed URLs.
drop policy if exists "Read protected font previews" on storage.objects;
create policy "Read protected font previews" on storage.objects for select to anon, authenticated
using (bucket_id='font-previews-v4' and name like 'v4/%' and exists (
  select 1 from public.font_catalogue f
  where (f.preview_path=storage.objects.name or (f.preview_metadata->>'layoutVersion'='12' and coalesce(f.preview_metadata->'slides','[]'::jsonb) @> jsonb_build_array(jsonb_build_object('path',storage.objects.name)))) and f.preview_metadata->>'version'='4'
    and f.published and public.collection_is_enabled(f.league,f.club)
));

-- Old preview and artwork paths remain private. Existing approved club crests
-- continue working through short-lived signed URLs.
drop policy if exists "Public read font covers" on storage.objects;
drop policy if exists "Read visible club crests" on storage.objects;
create policy "Read visible club crests" on storage.objects for select to anon, authenticated
using (bucket_id='font-covers' and name like 'club-crests/%' and exists (
  select 1 from public.catalogue_collections c
  where c.crest_path=storage.objects.name and c.enabled
));

-- Defense in depth: even an older broad permissive SELECT policy cannot expose
-- any private legacy preview, premium original, or unreferenced new preview.
drop policy if exists "ColeFonts protected asset read guard" on storage.objects;
create policy "ColeFonts protected asset read guard" on storage.objects
as restrictive for select to anon, authenticated
using (
  bucket_id not in ('font-files','font-covers','font-previews-v4')
  or public.is_colefonts_admin()
  or (bucket_id='font-files' and exists (
    select 1 from public.font_catalogue f where f.font_path=storage.objects.name
      and f.published and f.price=0 and public.collection_is_enabled(f.league,f.club)
  ))
  or (bucket_id='font-covers' and name like 'club-crests/%' and exists (
    select 1 from public.catalogue_collections c where c.crest_path=storage.objects.name and c.enabled
  ))
  or (bucket_id='font-previews-v4' and name like 'v4/%' and exists (
    select 1 from public.font_catalogue f where (f.preview_path=storage.objects.name or (f.preview_metadata->>'layoutVersion'='12' and coalesce(f.preview_metadata->'slides','[]'::jsonb) @> jsonb_build_array(jsonb_build_object('path',storage.objects.name))))
      and f.preview_metadata->>'version'='4' and f.published and public.collection_is_enabled(f.league,f.club)
  ))
);
-- Private image references used only by the admin's rendering studio.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('font-preview-artwork-v12','font-preview-artwork-v12',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "V12 artwork admin" on storage.objects;
create policy "V12 artwork admin" on storage.objects for all to authenticated
using (bucket_id='font-preview-artwork-v12' and public.is_colefonts_admin())
with check (bucket_id='font-preview-artwork-v12' and name like 'v12/%' and public.is_colefonts_admin());
drop policy if exists "V12 artwork private read" on storage.objects;
create policy "V12 artwork private read" on storage.objects as restrictive for select to anon,authenticated
using (bucket_id<>'font-preview-artwork-v12' or public.is_colefonts_admin());
drop policy if exists "V12 artwork private insert" on storage.objects;
create policy "V12 artwork private insert" on storage.objects as restrictive for insert to anon,authenticated
with check (bucket_id<>'font-preview-artwork-v12' or public.is_colefonts_admin());
drop policy if exists "V12 artwork private update" on storage.objects;
create policy "V12 artwork private update" on storage.objects as restrictive for update to anon,authenticated
using (bucket_id<>'font-preview-artwork-v12' or public.is_colefonts_admin())
with check (bucket_id<>'font-preview-artwork-v12' or public.is_colefonts_admin());
drop policy if exists "V12 artwork private delete" on storage.objects;
create policy "V12 artwork private delete" on storage.objects as restrictive for delete to anon,authenticated
using (bucket_id<>'font-preview-artwork-v12' or public.is_colefonts_admin());
commit;
