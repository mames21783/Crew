-- ============================================================
-- 0063: shorter links for customers.
--
-- A link ended in 64 random characters, which looks like spam in an email. New estimates,
-- invoices and documents to sign get 16 (cuadrix.app/e/k7mq2xw9tn4hc3pz).
--   * Still a secret: 28^16 possible links (about 77 bits), so nobody can guess one.
--   * No vowels, so a link never spells a word; no 0/1/l, which look alike.
--   * Links already sent keep their long ending and keep working.
-- Runs by itself on merge (test, then live). Safe to run more than once.
-- ============================================================

create or replace function public.new_link_token()
returns text
language sql
volatile
set search_path = ''
as $$
  -- gen_random_uuid() is cryptographically random. Bytes 6 and 8 of each hold fixed
  -- version bits, so only the others are used: 8 from each of two uuids.
  select string_agg(substr('23456789bcdfghjkmnpqrstvwxyz', 1 + get_byte(u.b, i) % 28, 1), '')
  from (values (uuid_send(gen_random_uuid())), (uuid_send(gen_random_uuid()))) as u (b)
  cross join unnest(array[0, 1, 2, 3, 4, 5, 7, 9]) as i;
$$;

revoke all on function public.new_link_token() from public, anon;
grant execute on function public.new_link_token() to authenticated, service_role;

alter table public.estimates alter column public_token set default public.new_link_token();
alter table public.invoices alter column public_token set default public.new_link_token();
alter table public.customer_documents alter column public_token set default public.new_link_token();

-- The functions behind the customer pages turned away anything under 32 characters.
-- Only that number changes; everything else in them, and who may call them, stays the same.
do $$
declare
  fn record;
begin
  for fn in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f' and p.prosrc like '%length(p_token) < 32%'
  loop
    execute replace(pg_get_functiondef(fn.oid), 'length(p_token) < 32', 'length(p_token) < 16');
  end loop;
end;
$$;
