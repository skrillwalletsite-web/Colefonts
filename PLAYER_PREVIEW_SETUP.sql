-- ColeFonts V3: club directory and automatic, rasterized font previews.
-- Apply after the World Cup update. Existing font records, files, prices and visibility remain intact.
begin;
alter table public.catalogue_collections
  add column if not exists club_region text not null default '',
  add column if not exists crest_path text;
alter table public.font_catalogue
  add column if not exists competition text not null default '',
  add column if not exists preview_path text,
  add column if not exists specimen_path text,
  add column if not exists preview_metadata jsonb;
-- Preserve the existing admin-only RLS policy; only admins can change these fields.
grant update(club_region,crest_path) on public.catalogue_collections to authenticated;
-- Seed a separate global club directory. Leave existing enabled switches untouched.
-- Newly seeded clubs inherit a disabled switch from any matching old league collection.
with club_seed(name,region) as (values
  ('Arsenal', 'England'),
  ('Chelsea', 'England'),
  ('Manchester United', 'England'),
  ('Liverpool', 'England'),
  ('Tottenham Hotspur', 'England'),
  ('Manchester City', 'England'),
  ('Newcastle United', 'England'),
  ('Aston Villa', 'England'),
  ('Everton', 'England'),
  ('Leeds United', 'England'),
  ('Nottingham Forest', 'England'),
  ('Barcelona', 'Spain'),
  ('Real Madrid', 'Spain'),
  ('Atlético Madrid', 'Spain'),
  ('Sevilla', 'Spain'),
  ('Valencia', 'Spain'),
  ('Athletic Club', 'Spain'),
  ('Real Betis', 'Spain'),
  ('Villarreal', 'Spain'),
  ('Real Sociedad', 'Spain'),
  ('Bayern München', 'Germany'),
  ('Borussia Dortmund', 'Germany'),
  ('Bayer Leverkusen', 'Germany'),
  ('RB Leipzig', 'Germany'),
  ('Schalke 04', 'Germany'),
  ('Eintracht Frankfurt', 'Germany'),
  ('Borussia Mönchengladbach', 'Germany'),
  ('Werder Bremen', 'Germany'),
  ('AC Milan', 'Italy'),
  ('Inter Milan', 'Italy'),
  ('Juventus', 'Italy'),
  ('Napoli', 'Italy'),
  ('Roma', 'Italy'),
  ('Lazio', 'Italy'),
  ('Fiorentina', 'Italy'),
  ('Atalanta', 'Italy'),
  ('Paris Saint-Germain', 'France'),
  ('Marseille', 'France'),
  ('Lyon', 'France'),
  ('Monaco', 'France'),
  ('Lille', 'France'),
  ('Lens', 'France'),
  ('Benfica', 'Portugal'),
  ('Porto', 'Portugal'),
  ('Sporting CP', 'Portugal'),
  ('Braga', 'Portugal'),
  ('Ajax', 'Netherlands'),
  ('PSV Eindhoven', 'Netherlands'),
  ('Feyenoord', 'Netherlands'),
  ('Al Nassr', 'Saudi Arabia'),
  ('Al Hilal', 'Saudi Arabia'),
  ('Al Ittihad', 'Saudi Arabia'),
  ('Al Ahli', 'Saudi Arabia'),
  ('Al Shabab', 'Saudi Arabia'),
  ('Al Ettifaq', 'Saudi Arabia'),
  ('Inter Miami', 'United States'),
  ('LA Galaxy', 'United States'),
  ('LAFC', 'United States'),
  ('Seattle Sounders', 'United States'),
  ('Atlanta United', 'United States'),
  ('New York City FC', 'United States'),
  ('Toronto FC', 'Canada'),
  ('Vancouver Whitecaps', 'Canada'),
  ('CF Montréal', 'Canada'),
  ('Galatasaray', 'Türkiye'),
  ('Fenerbahçe', 'Türkiye'),
  ('Beşiktaş', 'Türkiye'),
  ('Trabzonspor', 'Türkiye'),
  ('Boca Juniors', 'Argentina'),
  ('River Plate', 'Argentina'),
  ('Racing Club', 'Argentina'),
  ('Independiente', 'Argentina'),
  ('Flamengo', 'Brazil'),
  ('Santos', 'Brazil'),
  ('Palmeiras', 'Brazil'),
  ('Corinthians', 'Brazil'),
  ('São Paulo', 'Brazil'),
  ('Vasco da Gama', 'Brazil'),
  ('Club América', 'Mexico'),
  ('Guadalajara (Chivas)', 'Mexico'),
  ('Tigres UANL', 'Mexico'),
  ('Cruz Azul', 'Mexico'),
  ('Monterrey', 'Mexico'),
  ('Celtic', 'Scotland'),
  ('Rangers', 'Scotland')
)
insert into public.catalogue_collections (league,name,club_region,enabled)
select 'club',s.name,s.region,
  coalesce((select bool_and(c.enabled)
    from public.catalogue_collections c
    where c.league in ('premier-league','laliga','serie-a','bundesliga','saudi-pro-league','mls')
      and c.normalized_name=lower(trim(s.name))),true)
from club_seed s
on conflict (league,normalized_name) do update
  set club_region=case when trim(public.catalogue_collections.club_region)=''
                       then excluded.club_region else public.catalogue_collections.club_region end;
-- Club-specific uploads are categorized by administrators; existing font rows are not guessed or moved.
-- Preview and crest images use the existing public font-covers image bucket. Original fonts stay
-- in the private font-files bucket under the existing price/published/visibility policy.
commit;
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
