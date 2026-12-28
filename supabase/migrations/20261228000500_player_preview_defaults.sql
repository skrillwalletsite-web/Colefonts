-- ColeFonts V3.1: editable collection player examples.
-- Applies after V3. The existing font files and generated previews are untouched.
begin;
alter table public.catalogue_collections add column if not exists preview_style jsonb;
-- Validate the shape of an optional public example style; no credentials or font data.
alter table public.catalogue_collections drop constraint if exists catalogue_collections_preview_style_check;
alter table public.catalogue_collections add constraint catalogue_collections_preview_style_check check (
  preview_style is null or (
    jsonb_typeof(preview_style)='object'
    and jsonb_typeof(preview_style->'text')='string'
    and length(trim(preview_style->>'text')) between 1 and 24
    and jsonb_typeof(preview_style->'number')='string'
    and (preview_style->>'number') ~ '^[0-9]{1,3}$'
    and jsonb_typeof(preview_style->'background')='string'
    and (preview_style->>'background') ~ '^#[0-9a-fA-F]{6}$'
    and jsonb_typeof(preview_style->'foreground')='string'
    and (preview_style->>'foreground') ~ '^#[0-9a-fA-F]{6}$'
  ) is true
);
-- The existing admin-only row policy still controls all collection updates.
grant update(preview_style) on public.catalogue_collections to authenticated;
commit;
