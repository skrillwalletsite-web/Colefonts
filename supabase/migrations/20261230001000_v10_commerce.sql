-- ColeFonts V10: after V6/V7 catalogue setup. Safe to rerun; no records removed.
begin;
alter table public.font_catalogue drop constraint if exists font_catalogue_fixed_price_v7;
alter table public.font_catalogue alter column price set default 2.00;
update public.font_catalogue set price=2.00 where price is distinct from 2.00;
alter table public.font_catalogue drop constraint if exists font_catalogue_fixed_price_v10;
alter table public.font_catalogue add constraint font_catalogue_fixed_price_v10 check(price=2.00);
drop policy if exists "Public read free published font files" on storage.objects;
update storage.buckets set public=false where id in ('font-files','font-covers','font-previews-v4');
drop policy if exists "V10 originals private guard" on storage.objects;
create policy "V10 originals private guard" on storage.objects as restrictive for select to anon,authenticated
using(bucket_id <> 'font-files' or public.is_colefonts_admin());

create table if not exists public.colefonts_orders (
  reference text primary key check(reference ~ '^cf-[a-f0-9]{32}$'),
  email text not null check(char_length(email) between 3 and 254),
  currency text not null check(currency in ('NGN','USD')),
  mode text not null check(mode in ('test','live')),
  amount_minor integer not null check(amount_minor>0),
  items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items) between 1 and 20),
  status text not null default 'pending' check(status in ('pending','paid','revoked')),
  checkout_url text,
  provider_id text unique,
  paid_at timestamptz,
  email_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.colefonts_font_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check(char_length(name) between 1 and 100),
  email text not null check(char_length(email) between 3 and 254),
  category text not null check(category in ('premier-league','laliga','serie-a','bundesliga','ligue-1','saudi-pro-league','mls','club','world-cup','other')),
  club text not null check(char_length(club) between 1 and 120),
  season text not null check(char_length(season) between 1 and 30),
  details text not null default '' check(char_length(details)<=1500),
  reference_path text,
  status text not null default 'pending' check(status in ('pending','in_progress','available','unavailable')),
  font_id uuid references public.font_catalogue(id) on delete set null,
  notified_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.colefonts_rate_limits (
  key text not null, bucket bigint not null, hits integer not null default 1, primary key(key,bucket)
);
alter table public.colefonts_orders enable row level security;
alter table public.colefonts_font_requests enable row level security;
alter table public.colefonts_rate_limits enable row level security;
revoke all on public.colefonts_orders,public.colefonts_font_requests,public.colefonts_rate_limits from public,anon,authenticated;
grant select on public.colefonts_orders,public.colefonts_font_requests to authenticated;
grant select on public.colefonts_admins to service_role;
grant all on public.colefonts_orders,public.colefonts_font_requests,public.colefonts_rate_limits to service_role;
drop policy if exists "Read orders as admin" on public.colefonts_orders;
create policy "Read orders as admin" on public.colefonts_orders for select to authenticated using(public.is_colefonts_admin());
drop policy if exists "Read requests as admin" on public.colefonts_font_requests;
create policy "Read requests as admin" on public.colefonts_font_requests for select to authenticated using(public.is_colefonts_admin());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('colefonts-requests','colefonts-requests',false,1572864,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=1572864,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Request references private guard" on storage.objects;
create policy "Request references private guard" on storage.objects as restrictive for select to anon,authenticated
using (bucket_id <> 'colefonts-requests' or public.is_colefonts_admin());
drop policy if exists "Request reference insert guard" on storage.objects;
create policy "Request reference insert guard" on storage.objects as restrictive for insert to anon,authenticated with check(bucket_id <> 'colefonts-requests');
drop policy if exists "Request reference update guard" on storage.objects;
create policy "Request reference update guard" on storage.objects as restrictive for update to anon,authenticated using(bucket_id <> 'colefonts-requests') with check(bucket_id <> 'colefonts-requests');
drop policy if exists "Request reference delete guard" on storage.objects;
create policy "Request reference delete guard" on storage.objects as restrictive for delete to anon,authenticated using(bucket_id <> 'colefonts-requests');
drop policy if exists "Request references admin read" on storage.objects;
create policy "Request references admin read" on storage.objects for select to authenticated
using(bucket_id='colefonts-requests' and public.is_colefonts_admin());
-- Originals associated with an initiated order are retained even if catalogue records are replaced.
create or replace function public.colefonts_order_asset_retained(p_path text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.colefonts_orders o
  where o.mode='live' and o.status in ('paid','pending')
  and o.items @> jsonb_build_array(jsonb_build_object('path',p_path)));
$$;
revoke all on function public.colefonts_order_asset_retained(text) from public;
grant execute on function public.colefonts_order_asset_retained(text) to authenticated,anon;
drop policy if exists "Retain purchased originals" on storage.objects;
create policy "Retain purchased originals" on storage.objects as restrictive for delete to anon,authenticated
using(bucket_id <> 'font-files' or not public.colefonts_order_asset_retained(name));
drop policy if exists "Do not overwrite purchased originals" on storage.objects;
create policy "Do not overwrite purchased originals" on storage.objects as restrictive for update to anon,authenticated
using(bucket_id <> 'font-files' or not public.colefonts_order_asset_retained(name))
with check(bucket_id <> 'font-files' or not public.colefonts_order_asset_retained(name));

create or replace function public.colefonts_rate(p_key text,p_limit integer,p_window integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer; b bigint;
begin
  b:=floor(extract(epoch from now())/p_window);
  insert into public.colefonts_rate_limits(key,bucket,hits) values(p_key,b,1)
  on conflict(key,bucket) do update set hits=public.colefonts_rate_limits.hits+1 returning hits into n;
  return n<=p_limit;
end $$;
revoke all on function public.colefonts_rate(text,integer,integer) from public,anon,authenticated;
grant execute on function public.colefonts_rate(text,integer,integer) to service_role;

create or replace function public.colefonts_create_order(p_reference text,p_email text,p_currency text,p_mode text,p_ids uuid[])
returns public.colefonts_orders language plpgsql security definer set search_path='' as $$
declare snapshot jsonb; n integer; result public.colefonts_orders;
begin
  if p_currency is null or p_mode is null or p_ids is null or p_currency not in ('NGN','USD') or p_mode not in ('live','test') or cardinality(p_ids) not between 1 and 20
  then raise exception 'Invalid order'; end if;
  select jsonb_agg(jsonb_build_object('id',f.id,'name',f.name,'path',f.font_path) order by f.id),count(*)
  into snapshot,n from public.font_catalogue f
  where f.id=any(p_ids) and f.published and public.collection_is_enabled(f.league,f.club)
    and (f.league<>'country' or public.collection_is_enabled('world-cup',f.club))
    and f.price=2.00 and exists(select 1 from storage.objects s where s.bucket_id='font-files' and s.name=f.font_path);
  if n<>cardinality(p_ids) or n=0 then raise exception 'A font is no longer available'; end if;
  insert into public.colefonts_orders(reference,email,currency,mode,amount_minor,items)
  values(p_reference,p_email,p_currency,p_mode,n*case when p_currency='NGN' then 200000 else 200 end,snapshot)
  returning * into result;
  return result;
end $$;
revoke all on function public.colefonts_create_order(text,text,text,text,uuid[]) from public,anon,authenticated;
grant execute on function public.colefonts_create_order(text,text,text,text,uuid[]) to service_role;
commit;
