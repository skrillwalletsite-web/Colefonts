-- ColeFonts V5 — add only the Ligue 1 league-wide collection.
-- Run ONCE (or safely re-run) on the existing V4/V4.1 Supabase project.
-- No font data, visibility settings, passwords, storage or security policies are changed.
begin;

alter table public.font_catalogue drop constraint if exists font_catalogue_league_check;
alter table public.font_catalogue add constraint font_catalogue_league_check
  check (league in ('premier-league','laliga','serie-a','bundesliga','ligue-1','saudi-pro-league','mls','country','world-cup','club'));

alter table public.catalogue_collections drop constraint if exists catalogue_collections_league_check;
alter table public.catalogue_collections add constraint catalogue_collections_league_check
  check (league in ('premier-league','laliga','serie-a','bundesliga','ligue-1','saudi-pro-league','mls','country','world-cup','club'));

insert into public.catalogue_collections (league,name)
values ('ligue-1','League-wide')
on conflict (league,normalized_name) do nothing;

commit;
