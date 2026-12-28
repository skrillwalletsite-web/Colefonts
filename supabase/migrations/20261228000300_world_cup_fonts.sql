-- ColeFonts: add World Cup fonts without renaming or deleting existing club records.
-- Apply after V2.1 collection visibility setup. This migration is safe to re-run.
begin;

alter table public.font_catalogue drop constraint if exists font_catalogue_league_check;
alter table public.font_catalogue add constraint font_catalogue_league_check
  check (league in ('premier-league','laliga','serie-a','bundesliga','saudi-pro-league','mls','country','world-cup','club'));

alter table public.catalogue_collections drop constraint if exists catalogue_collections_league_check;
alter table public.catalogue_collections add constraint catalogue_collections_league_check
  check (league in ('premier-league','laliga','serie-a','bundesliga','saudi-pro-league','mls','country','world-cup','club'));

insert into public.catalogue_collections (league,name)
values ('world-cup','Tournament-wide')
on conflict (league,normalized_name) do nothing;

-- Use the existing national-team directory. These are available catalogue labels,
-- not a claim that every team played in each World Cup.
-- Initial visibility follows the country directory; later settings are independent.
insert into public.catalogue_collections (league,name,enabled)
select 'world-cup',name,enabled from public.catalogue_collections
where league='country'
on conflict (league,normalized_name) do nothing;

-- Existing permissions, collection visibility policies and font files remain unchanged.
commit;
