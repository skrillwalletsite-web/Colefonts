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
