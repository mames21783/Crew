-- Cuadrix: the owner's own logo, shown in their app and on everything
-- their customers see (estimates, invoices, signing pages).
-- Safe to run more than once. Run it before the app update that uses it;
-- until then the app shows the business name with no logo.

-- ---------------------------------------------------------------
-- Where the logo is kept: "<business id>/<random>.<png|jpg|webp>"
-- in the "logos" storage bucket. Empty means no logo.
-- ---------------------------------------------------------------
alter table public.businesses
  add column if not exists logo_path text;

alter table public.businesses drop constraint if exists businesses_logo_path_check;
alter table public.businesses add constraint businesses_logo_path_check
  check (logo_path is null or (
    logo_path ~ '^[0-9a-f-]{36}/[0-9a-f]{32}\.(png|jpg|webp)$'
    and split_part(logo_path, '/', 1) = id::text
  ));

-- ---------------------------------------------------------------
-- The bucket. Public, because customers open estimates without
-- signing in; file names are random, so nobody can guess one.
-- 1 MB at most (the app shrinks photos to about 600 px first).
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- True when the signed-in person is an owner or office helper of the
-- business named by the first folder of a logo file.
create or replace function public.manages_logo_folder(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  folder text := split_part(object_name, '/', 1);
begin
  if folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return public.is_manager(folder::uuid);
end;
$$;

revoke all on function public.manages_logo_folder(text) from public;
grant execute on function public.manages_logo_folder(text) to authenticated;

-- Owners and office helpers can add, see and remove files only in
-- their own business's folder. Crew members can't change the logo.
drop policy if exists "managers add logo" on storage.objects;
create policy "managers add logo" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'logos' and public.manages_logo_folder(name));

drop policy if exists "managers read logo" on storage.objects;
create policy "managers read logo" on storage.objects
  for select to authenticated
  using (bucket_id = 'logos' and public.manages_logo_folder(name));

drop policy if exists "managers remove logo" on storage.objects;
create policy "managers remove logo" on storage.objects
  for delete to authenticated
  using (bucket_id = 'logos' and public.manages_logo_folder(name));

-- ---------------------------------------------------------------
-- The logo behind a customer's link (estimate or invoice), so every
-- customer page can show it. Kept apart from get_public_estimate and
-- get_public_invoice so new customer pages (like signing) can reuse it.
-- ---------------------------------------------------------------
create or replace function public.get_public_branding(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  biz uuid;
begin
  if p_token is null or length(p_token) < 32 then
    return null;
  end if;

  select e.business_id into biz from public.estimates e
  where e.public_token = p_token
    and (e.status <> 'draft' or public.is_manager(e.business_id));
  if biz is null then
    select i.business_id into biz from public.invoices i where i.public_token = p_token;
  end if;
  if biz is null then
    return null;
  end if;

  return (select jsonb_build_object('name', b.name, 'logo_path', b.logo_path)
          from public.businesses b where b.id = biz);
end;
$$;

revoke all on function public.get_public_branding(text) from public;
grant execute on function public.get_public_branding(text) to anon, authenticated;
