-- ColeFonts V11: private file passwords. Apply AFTER the V10 setup.
-- No existing catalogue records, files, orders, prices or admin accounts are removed.
begin;

-- Separate from font_catalogue and order snapshots: no public responses contain passwords.
-- Store per immutable storage path, so a replacement file cannot change earlier purchases.
create table if not exists public.colefonts_file_passwords (
  font_path text primary key,
  file_password text not null check (char_length(file_password) between 1 and 256 and file_password !~ '[[:cntrl:]]'),
  updated_at timestamptz not null default now()
);
alter table public.colefonts_file_passwords enable row level security;
revoke all on public.colefonts_file_passwords from public, anon, authenticated;
grant select on public.colefonts_file_passwords to service_role;
-- No browser role can read/write this table directly (even a catalogue admin).
-- The server uses its service role only after payment verification.

create or replace function public.colefonts_has_file_password(p_path text)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_colefonts_admin() then
    raise exception 'Not authorized' using errcode='42501';
  end if;
  -- Only return a boolean, not the saved password.
  return exists(select 1 from public.colefonts_file_passwords where font_path=p_path);
end;
$$;
revoke all on function public.colefonts_has_file_password(text) from public, anon, authenticated;
grant execute on function public.colefonts_has_file_password(text) to authenticated;

-- Save the catalogue metadata and its private password in ONE transaction.
-- The admin check is required even though the RPC is privileged.
create or replace function public.colefonts_save_font_with_password(
  p_id uuid, p_expected_path text, p_values jsonb, p_password_action text, p_password text
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v public.font_catalogue;
  saved_id uuid;
  existing_path text;
begin
  if not public.is_colefonts_admin() then
    raise exception 'Not authorized' using errcode='42501';
  end if;
  if p_password_action is null or p_password_action not in ('keep','set','clear')
    or (p_password_action='set' and (p_password is null or char_length(p_password) not between 1 and 256 or p_password ~ '[[:cntrl:]]'))
    or (p_password_action<>'set' and p_password is not null)
  then raise exception 'Invalid file password settings'; end if;

  if p_values is null or jsonb_typeof(p_values)<>'object' then
    raise exception 'Invalid catalogue fields';
  end if;
  v := jsonb_populate_record(null::public.font_catalogue, p_values);
  if v.font_path is null or v.price is distinct from 2.00 then
    raise exception 'Invalid font file or price';
  end if;

  if p_id is not null then
    select f.font_path into existing_path from public.font_catalogue f where f.id=p_id for update;
    if not found or existing_path is distinct from p_expected_path then
      raise exception 'The font has changed. Refresh and edit it again.';
    end if;
  end if;
  if not exists(select 1 from storage.objects where bucket_id='font-files' and name=v.font_path) then
    raise exception 'The uploaded font file is missing.';
  end if;

  -- Never carry an old file's password to a newly uploaded file automatically.
  if p_password_action='keep' and (p_id is null or existing_path is distinct from v.font_path) then
    raise exception 'Enter the new file password, or leave it unprotected.';
  end if;
  if p_id is null then
    insert into public.font_catalogue (
      name,league,club,season,description,competition,price,published,is_hot,font_path,
      cover_path,preview_path,specimen_path,preview_metadata
    ) values (
      v.name,v.league,v.club,v.season,v.description,v.competition,v.price,v.published,v.is_hot,v.font_path,
      v.cover_path,v.preview_path,v.specimen_path,v.preview_metadata
    ) returning id into saved_id;
  else
    update public.font_catalogue set name=v.name,league=v.league,club=v.club,season=v.season,
      description=v.description,competition=v.competition,price=v.price,published=v.published,
      is_hot=v.is_hot,font_path=v.font_path,cover_path=v.cover_path,preview_path=v.preview_path,
      specimen_path=v.specimen_path,preview_metadata=v.preview_metadata
      where id=p_id returning id into saved_id;
  end if;

  if p_password_action='set' then
    insert into public.colefonts_file_passwords(font_path,file_password)
    values(v.font_path,p_password)
    on conflict(font_path) do update set file_password=excluded.file_password, updated_at=now();
  elsif p_password_action='clear' then
    delete from public.colefonts_file_passwords where font_path=v.font_path;
  end if;
  -- Old file/password pairs remain intact for verified earlier orders.
  return saved_id;
end;
$$;
revoke all on function public.colefonts_save_font_with_password(uuid,text,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.colefonts_save_font_with_password(uuid,text,jsonb,text,text) to authenticated;

-- Abort the migration if a pre-existing grant would make the password table
-- directly accessible to browser roles or allow the anonymous RPCs.
do $$
begin
  if has_table_privilege('anon','public.colefonts_file_passwords','SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('authenticated','public.colefonts_file_passwords','SELECT,INSERT,UPDATE,DELETE')
    or has_function_privilege('anon','public.colefonts_has_file_password(text)','EXECUTE')
    or has_function_privilege('anon','public.colefonts_save_font_with_password(uuid,text,jsonb,text,text)','EXECUTE')
    or not has_table_privilege('service_role','public.colefonts_file_passwords','SELECT')
  then raise exception 'Private password permission check failed; migration rolled back'; end if;
end $$;

commit;
