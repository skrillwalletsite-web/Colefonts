-- ColeFonts V3 full setup: run this entire file in the Supabase SQL Editor.
begin;
/*
# Create jerseys table and storage bucket for admin-uploaded kit photos

1. New Tables
- `jerseys`: one row per uploaded jersey photo.
  - `id` (uuid, primary key)
  - `font_id` (integer, not null) — matches the font id in the app catalog (0-7)
  - `club` (text, not null) — e.g. "Arsenal"
  - `season` (text, not null) — e.g. "2026/27 home kit"
  - `image_path` (text, not null) — path of the photo inside the `jerseys` storage bucket
  - `created_at` (timestamptz, default now())
2. Storage
- Create a public storage bucket `jerseys` for kit photos.
3. Security
- Enable RLS on `jerseys`.
- The storefront has no sign-in, so this is a single-tenant app: all access runs as `anon`.
  Public read of jerseys; anonymous insert/update/delete is required because the admin
  dashboard runs without authentication (documented single-tenant choice, not a shortcut).
- Grant SELECT, INSERT, UPDATE, DELETE on `jerseys` to anon + authenticated.
- Storage policies: public read on the bucket; anon can upload, update and delete objects
  (needed for the unauthenticated admin dashboard to manage photos).
4. Notes
- Only one jersey per font is shown in the UI; the admin page replaces the row per font.
*/

CREATE TABLE IF NOT EXISTS jerseys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  font_id integer NOT NULL,
  club text NOT NULL,
  season text NOT NULL,
  image_path text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE jerseys ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON jerseys TO anon, authenticated;

DROP POLICY IF EXISTS "Public read jerseys" ON jerseys;
CREATE POLICY "Public read jerseys"
ON jerseys FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Admin insert jerseys" ON jerseys;
CREATE POLICY "Admin insert jerseys"
ON jerseys FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Admin update jerseys" ON jerseys;
CREATE POLICY "Admin update jerseys"
ON jerseys FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Admin delete jerseys" ON jerseys;
CREATE POLICY "Admin delete jerseys"
ON jerseys FOR DELETE
TO anon, authenticated
USING (true);

-- Storage bucket for jersey photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('jerseys', 'jerseys', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read jersey images" ON storage.objects;
CREATE POLICY "Public read jersey images"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'jerseys');

DROP POLICY IF EXISTS "Admin upload jersey images" ON storage.objects;
CREATE POLICY "Admin upload jersey images"
ON storage.objects FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id = 'jerseys');

DROP POLICY IF EXISTS "Admin update jersey images" ON storage.objects;
CREATE POLICY "Admin update jersey images"
ON storage.objects FOR UPDATE
TO anon, authenticated
USING (bucket_id = 'jerseys')
WITH CHECK (bucket_id = 'jerseys');

DROP POLICY IF EXISTS "Admin delete jersey images" ON storage.objects;
CREATE POLICY "Admin delete jersey images"
ON storage.objects FOR DELETE
TO anon, authenticated
USING (bucket_id = 'jerseys');

-- Apply after 20261217201339_create_jerseys_table_and_bucket.sql.
-- Existing jersey rows and files are preserved.
create table if not exists public.colefonts_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.colefonts_admins enable row level security;
revoke all on public.colefonts_admins from anon, authenticated;
grant select on public.colefonts_admins to authenticated;
drop policy if exists "Admin can read own membership" on public.colefonts_admins;
create policy "Admin can read own membership" on public.colefonts_admins for select to authenticated using (user_id = auth.uid());

create or replace function public.is_colefonts_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.colefonts_admins where user_id = auth.uid()); $$;
revoke all on function public.is_colefonts_admin() from public;
grant execute on function public.is_colefonts_admin() to anon, authenticated;

create table if not exists public.font_catalogue (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  league text not null check (league in ('premier-league','laliga','bundesliga','serie-a','saudi-pro-league','club')),
  club text not null check (char_length(trim(club)) between 1 and 100),
  season text not null check (season ~ '^[0-9]{4}/[0-9]{2}$'),
  description text not null default '' check (char_length(description) <= 5000),
  price numeric(10,2) not null default 0 check (price >= 0),
  font_path text not null unique,
  cover_path text,
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists font_catalogue_league_club_season_idx on public.font_catalogue(league, club, season);
alter table public.font_catalogue enable row level security;
revoke all on public.font_catalogue from anon, authenticated;
grant select on public.font_catalogue to anon, authenticated;
grant insert, update, delete on public.font_catalogue to authenticated;
drop policy if exists "Read published fonts" on public.font_catalogue;
create policy "Read published fonts" on public.font_catalogue for select to anon, authenticated using (published or public.is_colefonts_admin());
drop policy if exists "Manage catalogue" on public.font_catalogue;
create policy "Manage catalogue" on public.font_catalogue for all to authenticated using (public.is_colefonts_admin()) with check (public.is_colefonts_admin());

-- Replace the original anonymous write grants and policies.
revoke insert, update, delete on public.jerseys from anon;
drop policy if exists "Admin insert jerseys" on public.jerseys;
drop policy if exists "Admin update jerseys" on public.jerseys;
drop policy if exists "Admin delete jerseys" on public.jerseys;
create policy "Admin insert jerseys" on public.jerseys for insert to authenticated with check (public.is_colefonts_admin());
create policy "Admin update jerseys" on public.jerseys for update to authenticated using (public.is_colefonts_admin()) with check (public.is_colefonts_admin());
create policy "Admin delete jerseys" on public.jerseys for delete to authenticated using (public.is_colefonts_admin());

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('font-files','font-files',false,10485760,null),
       ('font-covers','font-covers',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admin upload jersey images" on storage.objects;
drop policy if exists "Admin update jersey images" on storage.objects;
drop policy if exists "Admin delete jersey images" on storage.objects;
drop policy if exists "ColeFonts admin assets" on storage.objects;
create policy "ColeFonts admin assets" on storage.objects for all to authenticated
using (bucket_id in ('jerseys','font-files','font-covers') and public.is_colefonts_admin())
with check (bucket_id in ('jerseys','font-files','font-covers') and public.is_colefonts_admin());
drop policy if exists "Public read font covers" on storage.objects;
create policy "Public read font covers" on storage.objects for select to anon, authenticated using (bucket_id = 'font-covers');
drop policy if exists "Public read free published font files" on storage.objects;
create policy "Public read free published font files" on storage.objects for select to anon, authenticated
using (bucket_id = 'font-files' and exists(select 1 from public.font_catalogue f where f.font_path = storage.objects.name and f.published and f.price = 0));

-- ColeFonts V2.1: searchable collections, additional leagues and national teams.
-- Apply after the original V2 admin-security migration. Safe to re-run.
alter table public.font_catalogue drop constraint if exists font_catalogue_league_check;
alter table public.font_catalogue add constraint font_catalogue_league_check
  check (league in ('premier-league','laliga','serie-a','bundesliga','saudi-pro-league','mls','country','world-cup','club'));
alter table public.font_catalogue drop constraint if exists font_catalogue_season_check;
alter table public.font_catalogue add constraint font_catalogue_season_check
  check (season ~ '^[0-9]{4}(/[0-9]{2})?$');

create table if not exists public.catalogue_collections (
  league text not null check (league in ('premier-league','laliga','serie-a','bundesliga','saudi-pro-league','mls','country','world-cup','club')),
  name text not null check (char_length(trim(name)) between 1 and 100),
  normalized_name text generated always as (lower(trim(name))) stored,
  enabled boolean not null default true,
  primary key (league, normalized_name)
);
alter table public.catalogue_collections enable row level security;
revoke all on public.catalogue_collections from anon, authenticated;
grant select on public.catalogue_collections to anon, authenticated;
grant insert on public.catalogue_collections to authenticated;
grant update(enabled) on public.catalogue_collections to authenticated;
drop policy if exists "Read enabled collections" on public.catalogue_collections;
create policy "Read enabled collections" on public.catalogue_collections for select to anon, authenticated
using (enabled or public.is_colefonts_admin());
drop policy if exists "Admin add collections" on public.catalogue_collections;
create policy "Admin add collections" on public.catalogue_collections for insert to authenticated
with check (public.is_colefonts_admin());
drop policy if exists "Admin toggle collections" on public.catalogue_collections;
create policy "Admin toggle collections" on public.catalogue_collections for update to authenticated
using (public.is_colefonts_admin()) with check (public.is_colefonts_admin());

-- Cross-season club suggestions; ISO countries/territories and home nations, plus Kosovo.
-- Re-running preserves visibility choices.
insert into public.catalogue_collections (league,name) values
  ('premier-league', 'League-wide'),
  ('premier-league', 'Arsenal'),
  ('premier-league', 'Aston Villa'),
  ('premier-league', 'Bournemouth'),
  ('premier-league', 'Brentford'),
  ('premier-league', 'Brighton & Hove Albion'),
  ('premier-league', 'Burnley'),
  ('premier-league', 'Chelsea'),
  ('premier-league', 'Coventry City'),
  ('premier-league', 'Crystal Palace'),
  ('premier-league', 'Everton'),
  ('premier-league', 'Fulham'),
  ('premier-league', 'Ipswich Town'),
  ('premier-league', 'Leeds United'),
  ('premier-league', 'Leicester City'),
  ('premier-league', 'Liverpool'),
  ('premier-league', 'Manchester City'),
  ('premier-league', 'Manchester United'),
  ('premier-league', 'Newcastle United'),
  ('premier-league', 'Nottingham Forest'),
  ('premier-league', 'Sheffield United'),
  ('premier-league', 'Southampton'),
  ('premier-league', 'Sunderland'),
  ('premier-league', 'Tottenham Hotspur'),
  ('premier-league', 'West Bromwich Albion'),
  ('premier-league', 'West Ham United'),
  ('premier-league', 'Wolverhampton Wanderers'),
  ('laliga', 'League-wide'),
  ('laliga', 'Alavés'),
  ('laliga', 'Almería'),
  ('laliga', 'Athletic Club'),
  ('laliga', 'Atlético Madrid'),
  ('laliga', 'Barcelona'),
  ('laliga', 'Celta Vigo'),
  ('laliga', 'Cádiz'),
  ('laliga', 'Deportivo La Coruña'),
  ('laliga', 'Elche'),
  ('laliga', 'Espanyol'),
  ('laliga', 'Getafe'),
  ('laliga', 'Girona'),
  ('laliga', 'Granada'),
  ('laliga', 'Las Palmas'),
  ('laliga', 'Leganés'),
  ('laliga', 'Levante'),
  ('laliga', 'Mallorca'),
  ('laliga', 'Málaga'),
  ('laliga', 'Osasuna'),
  ('laliga', 'Rayo Vallecano'),
  ('laliga', 'Real Betis'),
  ('laliga', 'Real Madrid'),
  ('laliga', 'Real Oviedo'),
  ('laliga', 'Real Sociedad'),
  ('laliga', 'Real Valladolid'),
  ('laliga', 'Sevilla'),
  ('laliga', 'Sporting Gijón'),
  ('laliga', 'Valencia'),
  ('laliga', 'Villarreal'),
  ('serie-a', 'League-wide'),
  ('serie-a', 'AC Milan'),
  ('serie-a', 'Atalanta'),
  ('serie-a', 'Bologna'),
  ('serie-a', 'Cagliari'),
  ('serie-a', 'Como'),
  ('serie-a', 'Cremonese'),
  ('serie-a', 'Empoli'),
  ('serie-a', 'Fiorentina'),
  ('serie-a', 'Frosinone'),
  ('serie-a', 'Genoa'),
  ('serie-a', 'Hellas Verona'),
  ('serie-a', 'Inter Milan'),
  ('serie-a', 'Juventus'),
  ('serie-a', 'Lazio'),
  ('serie-a', 'Lecce'),
  ('serie-a', 'Monza'),
  ('serie-a', 'Napoli'),
  ('serie-a', 'Palermo'),
  ('serie-a', 'Parma'),
  ('serie-a', 'Pisa'),
  ('serie-a', 'Roma'),
  ('serie-a', 'Salernitana'),
  ('serie-a', 'Sampdoria'),
  ('serie-a', 'Sassuolo'),
  ('serie-a', 'Spezia'),
  ('serie-a', 'Torino'),
  ('serie-a', 'Udinese'),
  ('serie-a', 'Venezia'),
  ('bundesliga', 'League-wide'),
  ('bundesliga', 'Augsburg'),
  ('bundesliga', 'Bayer Leverkusen'),
  ('bundesliga', 'Bayern München'),
  ('bundesliga', 'Bochum'),
  ('bundesliga', 'Borussia Dortmund'),
  ('bundesliga', 'Borussia Mönchengladbach'),
  ('bundesliga', 'Darmstadt 98'),
  ('bundesliga', 'Eintracht Frankfurt'),
  ('bundesliga', 'FC Köln'),
  ('bundesliga', 'Fortuna Düsseldorf'),
  ('bundesliga', 'Freiburg'),
  ('bundesliga', 'Hamburger SV'),
  ('bundesliga', 'Hannover 96'),
  ('bundesliga', 'Heidenheim'),
  ('bundesliga', 'Hertha BSC'),
  ('bundesliga', 'Hoffenheim'),
  ('bundesliga', 'Holstein Kiel'),
  ('bundesliga', 'Mainz 05'),
  ('bundesliga', 'Paderborn'),
  ('bundesliga', 'RB Leipzig'),
  ('bundesliga', 'Schalke 04'),
  ('bundesliga', 'St. Pauli'),
  ('bundesliga', 'Stuttgart'),
  ('bundesliga', 'Union Berlin'),
  ('bundesliga', 'Werder Bremen'),
  ('bundesliga', 'Wolfsburg'),
  ('saudi-pro-league', 'League-wide'),
  ('saudi-pro-league', 'Abha'),
  ('saudi-pro-league', 'Al Ahli'),
  ('saudi-pro-league', 'Al Akhdoud'),
  ('saudi-pro-league', 'Al Ettifaq'),
  ('saudi-pro-league', 'Al Fateh'),
  ('saudi-pro-league', 'Al Fayha'),
  ('saudi-pro-league', 'Al Hazem'),
  ('saudi-pro-league', 'Al Hilal'),
  ('saudi-pro-league', 'Al Ittihad'),
  ('saudi-pro-league', 'Al Khaleej'),
  ('saudi-pro-league', 'Al Kholood'),
  ('saudi-pro-league', 'Al Najma'),
  ('saudi-pro-league', 'Al Nassr'),
  ('saudi-pro-league', 'Al Qadsiah'),
  ('saudi-pro-league', 'Al Raed'),
  ('saudi-pro-league', 'Al Riyadh'),
  ('saudi-pro-league', 'Al Shabab'),
  ('saudi-pro-league', 'Al Taawoun'),
  ('saudi-pro-league', 'Al Tai'),
  ('saudi-pro-league', 'Al Wehda'),
  ('saudi-pro-league', 'Damac'),
  ('saudi-pro-league', 'NEOM SC'),
  ('saudi-pro-league', 'Ohod'),
  ('mls', 'League-wide'),
  ('mls', 'Atlanta United'),
  ('mls', 'Austin FC'),
  ('mls', 'CF Montréal'),
  ('mls', 'Charlotte FC'),
  ('mls', 'Chicago Fire'),
  ('mls', 'Colorado Rapids'),
  ('mls', 'Columbus Crew'),
  ('mls', 'D.C. United'),
  ('mls', 'FC Cincinnati'),
  ('mls', 'FC Dallas'),
  ('mls', 'Houston Dynamo'),
  ('mls', 'Inter Miami'),
  ('mls', 'LA Galaxy'),
  ('mls', 'Los Angeles FC'),
  ('mls', 'Minnesota United'),
  ('mls', 'Nashville SC'),
  ('mls', 'New England Revolution'),
  ('mls', 'New York City FC'),
  ('mls', 'New York Red Bulls'),
  ('mls', 'Orlando City'),
  ('mls', 'Philadelphia Union'),
  ('mls', 'Portland Timbers'),
  ('mls', 'Real Salt Lake'),
  ('mls', 'San Diego FC'),
  ('mls', 'San Jose Earthquakes'),
  ('mls', 'Seattle Sounders'),
  ('mls', 'Sporting Kansas City'),
  ('mls', 'St. Louis City SC'),
  ('mls', 'Toronto FC'),
  ('mls', 'Vancouver Whitecaps'),
  ('country', 'Afghanistan'),
  ('country', 'Åland Islands'),
  ('country', 'Albania'),
  ('country', 'Algeria'),
  ('country', 'American Samoa'),
  ('country', 'Andorra'),
  ('country', 'Angola'),
  ('country', 'Anguilla'),
  ('country', 'Antarctica'),
  ('country', 'Antigua & Barbuda'),
  ('country', 'Argentina'),
  ('country', 'Armenia'),
  ('country', 'Aruba'),
  ('country', 'Australia'),
  ('country', 'Austria'),
  ('country', 'Azerbaijan'),
  ('country', 'Bahamas'),
  ('country', 'Bahrain'),
  ('country', 'Bangladesh'),
  ('country', 'Barbados'),
  ('country', 'Belarus'),
  ('country', 'Belgium'),
  ('country', 'Belize'),
  ('country', 'Benin'),
  ('country', 'Bermuda'),
  ('country', 'Bhutan'),
  ('country', 'Bolivia'),
  ('country', 'Bosnia & Herzegovina'),
  ('country', 'Botswana'),
  ('country', 'Bouvet Island'),
  ('country', 'Brazil'),
  ('country', 'British Indian Ocean Territory'),
  ('country', 'British Virgin Islands'),
  ('country', 'Brunei'),
  ('country', 'Bulgaria'),
  ('country', 'Burkina Faso'),
  ('country', 'Burundi'),
  ('country', 'Cambodia'),
  ('country', 'Cameroon'),
  ('country', 'Canada'),
  ('country', 'Cape Verde'),
  ('country', 'Caribbean Netherlands'),
  ('country', 'Cayman Islands'),
  ('country', 'Central African Republic'),
  ('country', 'Chad'),
  ('country', 'Chile'),
  ('country', 'China'),
  ('country', 'Christmas Island'),
  ('country', 'Cocos (Keeling) Islands'),
  ('country', 'Colombia'),
  ('country', 'Comoros'),
  ('country', 'Congo'),
  ('country', 'Cook Islands'),
  ('country', 'Costa Rica'),
  ('country', 'Côte d’Ivoire'),
  ('country', 'Croatia'),
  ('country', 'Cuba'),
  ('country', 'Curaçao'),
  ('country', 'Cyprus'),
  ('country', 'Czechia'),
  ('country', 'Denmark'),
  ('country', 'Djibouti'),
  ('country', 'Dominica'),
  ('country', 'Dominican Republic'),
  ('country', 'DR Congo'),
  ('country', 'Ecuador'),
  ('country', 'Egypt'),
  ('country', 'El Salvador'),
  ('country', 'England'),
  ('country', 'Equatorial Guinea'),
  ('country', 'Eritrea'),
  ('country', 'Estonia'),
  ('country', 'Eswatini'),
  ('country', 'Ethiopia'),
  ('country', 'Falkland Islands'),
  ('country', 'Faroe Islands'),
  ('country', 'Fiji'),
  ('country', 'Finland'),
  ('country', 'France'),
  ('country', 'French Guiana'),
  ('country', 'French Polynesia'),
  ('country', 'French Southern Territories'),
  ('country', 'Gabon'),
  ('country', 'Gambia'),
  ('country', 'Georgia'),
  ('country', 'Germany'),
  ('country', 'Ghana'),
  ('country', 'Gibraltar'),
  ('country', 'Greece'),
  ('country', 'Greenland'),
  ('country', 'Grenada'),
  ('country', 'Guadeloupe'),
  ('country', 'Guam'),
  ('country', 'Guatemala'),
  ('country', 'Guernsey'),
  ('country', 'Guinea'),
  ('country', 'Guinea-Bissau'),
  ('country', 'Guyana'),
  ('country', 'Haiti'),
  ('country', 'Heard & McDonald Islands'),
  ('country', 'Honduras'),
  ('country', 'Hong Kong SAR China'),
  ('country', 'Hungary'),
  ('country', 'Iceland'),
  ('country', 'India'),
  ('country', 'Indonesia'),
  ('country', 'Iran'),
  ('country', 'Iraq'),
  ('country', 'Ireland'),
  ('country', 'Isle of Man'),
  ('country', 'Israel'),
  ('country', 'Italy'),
  ('country', 'Jamaica'),
  ('country', 'Japan'),
  ('country', 'Jersey'),
  ('country', 'Jordan'),
  ('country', 'Kazakhstan'),
  ('country', 'Kenya'),
  ('country', 'Kiribati'),
  ('country', 'Kosovo'),
  ('country', 'Kuwait'),
  ('country', 'Kyrgyzstan'),
  ('country', 'Laos'),
  ('country', 'Latvia'),
  ('country', 'Lebanon'),
  ('country', 'Lesotho'),
  ('country', 'Liberia'),
  ('country', 'Libya'),
  ('country', 'Liechtenstein'),
  ('country', 'Lithuania'),
  ('country', 'Luxembourg'),
  ('country', 'Macao SAR China'),
  ('country', 'Madagascar'),
  ('country', 'Malawi'),
  ('country', 'Malaysia'),
  ('country', 'Maldives'),
  ('country', 'Mali'),
  ('country', 'Malta'),
  ('country', 'Marshall Islands'),
  ('country', 'Martinique'),
  ('country', 'Mauritania'),
  ('country', 'Mauritius'),
  ('country', 'Mayotte'),
  ('country', 'Mexico'),
  ('country', 'Micronesia'),
  ('country', 'Moldova'),
  ('country', 'Monaco'),
  ('country', 'Mongolia'),
  ('country', 'Montenegro'),
  ('country', 'Montserrat'),
  ('country', 'Morocco'),
  ('country', 'Mozambique'),
  ('country', 'Myanmar (Burma)'),
  ('country', 'Namibia'),
  ('country', 'Nauru'),
  ('country', 'Nepal'),
  ('country', 'Netherlands'),
  ('country', 'New Caledonia'),
  ('country', 'New Zealand'),
  ('country', 'Nicaragua'),
  ('country', 'Niger'),
  ('country', 'Nigeria'),
  ('country', 'Niue'),
  ('country', 'Norfolk Island'),
  ('country', 'North Korea'),
  ('country', 'North Macedonia'),
  ('country', 'Northern Ireland'),
  ('country', 'Northern Mariana Islands'),
  ('country', 'Norway'),
  ('country', 'Oman'),
  ('country', 'Pakistan'),
  ('country', 'Palau'),
  ('country', 'Palestine'),
  ('country', 'Panama'),
  ('country', 'Papua New Guinea'),
  ('country', 'Paraguay'),
  ('country', 'Peru'),
  ('country', 'Philippines'),
  ('country', 'Pitcairn Islands'),
  ('country', 'Poland'),
  ('country', 'Portugal'),
  ('country', 'Puerto Rico'),
  ('country', 'Qatar'),
  ('country', 'Réunion'),
  ('country', 'Romania'),
  ('country', 'Russia'),
  ('country', 'Rwanda'),
  ('country', 'Samoa'),
  ('country', 'San Marino'),
  ('country', 'São Tomé & Príncipe'),
  ('country', 'Saudi Arabia'),
  ('country', 'Scotland'),
  ('country', 'Senegal'),
  ('country', 'Serbia'),
  ('country', 'Seychelles'),
  ('country', 'Sierra Leone'),
  ('country', 'Singapore'),
  ('country', 'Sint Maarten'),
  ('country', 'Slovakia'),
  ('country', 'Slovenia'),
  ('country', 'Solomon Islands'),
  ('country', 'Somalia'),
  ('country', 'South Africa'),
  ('country', 'South Georgia & South Sandwich Islands'),
  ('country', 'South Korea'),
  ('country', 'South Sudan'),
  ('country', 'Spain'),
  ('country', 'Sri Lanka'),
  ('country', 'St. Barthélemy'),
  ('country', 'St. Helena'),
  ('country', 'St. Kitts & Nevis'),
  ('country', 'St. Lucia'),
  ('country', 'St. Martin'),
  ('country', 'St. Pierre & Miquelon'),
  ('country', 'St. Vincent & Grenadines'),
  ('country', 'Sudan'),
  ('country', 'Suriname'),
  ('country', 'Svalbard & Jan Mayen'),
  ('country', 'Sweden'),
  ('country', 'Switzerland'),
  ('country', 'Syria'),
  ('country', 'Taiwan'),
  ('country', 'Tajikistan'),
  ('country', 'Tanzania'),
  ('country', 'Thailand'),
  ('country', 'Timor-Leste'),
  ('country', 'Togo'),
  ('country', 'Tokelau'),
  ('country', 'Tonga'),
  ('country', 'Trinidad & Tobago'),
  ('country', 'Tunisia'),
  ('country', 'Türkiye'),
  ('country', 'Turkmenistan'),
  ('country', 'Turks & Caicos Islands'),
  ('country', 'Tuvalu'),
  ('country', 'U.S. Outlying Islands'),
  ('country', 'U.S. Virgin Islands'),
  ('country', 'Uganda'),
  ('country', 'Ukraine'),
  ('country', 'United Arab Emirates'),
  ('country', 'United Kingdom'),
  ('country', 'United States'),
  ('country', 'Uruguay'),
  ('country', 'Uzbekistan'),
  ('country', 'Vanuatu'),
  ('country', 'Vatican City'),
  ('country', 'Venezuela'),
  ('country', 'Vietnam'),
  ('country', 'Wales'),
  ('country', 'Wallis & Futuna'),
  ('country', 'Western Sahara'),
  ('country', 'Yemen'),
  ('country', 'Zambia'),
  ('country', 'Zimbabwe'),
  ('club', 'League-wide')
on conflict (league,normalized_name) do nothing;

-- Register all existing custom clubs so no existing catalogue item disappears.
insert into public.catalogue_collections (league,name)
select distinct league,trim(club) from public.font_catalogue
on conflict (league,normalized_name) do nothing;

create or replace function public.register_font_collection()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.club := trim(new.club);
  insert into public.catalogue_collections (league,name) values (new.league,new.club)
  on conflict (league,normalized_name) do nothing;
  return new;
end;
$$;
revoke all on function public.register_font_collection() from public;
drop trigger if exists register_font_collection on public.font_catalogue;
create trigger register_font_collection before insert or update of league,club on public.font_catalogue
for each row execute function public.register_font_collection();

-- Catalogue visibility is enforced by Postgres, not merely by front-end filtering.
create or replace function public.collection_is_enabled(p_league text, p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.catalogue_collections c
    where c.league=p_league and c.normalized_name=lower(trim(p_name)) and c.enabled);
$$;
revoke all on function public.collection_is_enabled(text,text) from public;
grant execute on function public.collection_is_enabled(text,text) to anon, authenticated;
drop policy if exists "Read published fonts" on public.font_catalogue;
create policy "Read published fonts" on public.font_catalogue for select to anon, authenticated
using ((published and public.collection_is_enabled(league,club)) or public.is_colefonts_admin());
drop policy if exists "Public read free published font files" on storage.objects;
create policy "Public read free published font files" on storage.objects for select to anon, authenticated
using (bucket_id = 'font-files' and exists(select 1 from public.font_catalogue f
where f.font_path = storage.objects.name and f.published and f.price = 0
and public.collection_is_enabled(f.league,f.club)));
-- ColeFonts: add World Cup fonts without renaming or deleting existing club records.
-- Apply after V2.1 collection visibility setup. This migration is safe to re-run.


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

-- ColeFonts V3: club directory and automatic, rasterized font previews.
-- Apply after the World Cup update. Existing font records, files, prices and visibility remain intact.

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
-- ColeFonts V4: apply to the existing project; no font rows, admin memberships,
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
  where f.preview_path=storage.objects.name and f.preview_metadata->>'version'='4'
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
    select 1 from public.font_catalogue f where f.preview_path=storage.objects.name
      and f.preview_metadata->>'version'='4' and f.published and public.collection_is_enabled(f.league,f.club)
  ))
);
commit;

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


-- ColeFonts V6: apply once in the Supabase SQL Editor after V5.
-- Safe to run again. No original files, records, prices, or visibility settings are deleted.
begin;

alter table public.font_catalogue
  add column if not exists is_hot boolean not null default false;
grant update(is_hot) on public.font_catalogue to authenticated;

-- World Cup now owns the public national team directory. Preserve legacy rows
-- and create missing counterparts with the existing visibility switch.
insert into public.catalogue_collections (league,name,enabled)
select 'world-cup', name, enabled
from public.catalogue_collections where league='country'
on conflict (league,normalized_name) do nothing;

-- Strengthen the existing public visibility helper (used by both catalogue and
-- storage policies). Legacy country uploads only appear if BOTH switches are on.
create or replace function public.collection_is_enabled(p_league text, p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.catalogue_collections c
    where c.league=p_league and c.normalized_name=lower(trim(p_name)) and c.enabled
  ) and (
    p_league <> 'country' or exists (
      select 1 from public.catalogue_collections c
      where c.league='world-cup' and c.normalized_name=lower(trim(p_name)) and c.enabled
    )
  );
$$;
revoke all on function public.collection_is_enabled(text,text) from public;
grant execute on function public.collection_is_enabled(text,text) to anon, authenticated;

commit;
