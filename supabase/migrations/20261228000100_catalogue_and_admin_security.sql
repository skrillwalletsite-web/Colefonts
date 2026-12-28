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
