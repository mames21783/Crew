-- Cuadrix: photos (and tape-measure screenshots) on an estimate.
-- Shown on the estimate, in the customer's history, and to the customer
-- on their estimate link when the owner leaves "Customer sees it" on.
-- Safe to run more than once. Run it before the app update that uses it;
-- until then the estimate page just doesn't show the photos card.

create table if not exists public.estimate_photos (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  estimate_id uuid not null references public.estimates (id) on delete cascade,
  -- "<business id>/<random>.jpg" in the private "estimate-photos" bucket.
  path text not null unique,
  -- A short note, like a measurement: "Back wall 12 ft 4 in".
  caption text not null default '' check (length(caption) <= 200),
  show_customer boolean not null default true,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint estimate_photos_path_check check (
    path ~ '^[0-9a-f-]{36}/[0-9a-f]{32}\.(jpg|png|webp)$'
    and split_part(path, '/', 1) = business_id::text
  )
);

create index if not exists estimate_photos_estimate_idx on public.estimate_photos (estimate_id, created_at);

alter table public.estimate_photos enable row level security;

drop policy if exists "managers read estimate photos" on public.estimate_photos;
create policy "managers read estimate photos" on public.estimate_photos
  for select to authenticated using (public.is_manager(business_id));
drop policy if exists "managers add estimate photos" on public.estimate_photos;
create policy "managers add estimate photos" on public.estimate_photos
  for insert to authenticated with check (
    public.is_manager(business_id)
    and exists (select 1 from public.estimates e
                where e.id = estimate_id and e.business_id = estimate_photos.business_id)
  );
drop policy if exists "managers change estimate photos" on public.estimate_photos;
create policy "managers change estimate photos" on public.estimate_photos
  for update to authenticated using (public.is_manager(business_id)) with check (public.is_manager(business_id));
drop policy if exists "managers delete estimate photos" on public.estimate_photos;
create policy "managers delete estimate photos" on public.estimate_photos
  for delete to authenticated using (public.is_manager(business_id));

revoke all on public.estimate_photos from anon;
grant select, insert, update, delete on public.estimate_photos to authenticated;
grant all on public.estimate_photos to service_role;

-- ---------------------------------------------------------------
-- The bucket. Private: these are pictures of customers' homes, so
-- they're only reachable through short-lived signed links the app makes.
-- 2 MB at most (the phone shrinks photos to about 1600 px first).
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('estimate-photos', 'estimate-photos', false, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Same folder rule as logos: the first folder is the business id.
-- (manages_logo_folder comes from 0015_business_logo.sql.)
drop policy if exists "managers add estimate photo files" on storage.objects;
create policy "managers add estimate photo files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'estimate-photos' and public.manages_logo_folder(name));

drop policy if exists "managers read estimate photo files" on storage.objects;
create policy "managers read estimate photo files" on storage.objects
  for select to authenticated
  using (bucket_id = 'estimate-photos' and public.manages_logo_folder(name));

drop policy if exists "managers remove estimate photo files" on storage.objects;
create policy "managers remove estimate photo files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'estimate-photos' and public.manages_logo_folder(name));
