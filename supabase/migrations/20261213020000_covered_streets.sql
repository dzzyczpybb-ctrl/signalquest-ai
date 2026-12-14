-- Streets an owner has marketed on. Never who lives there or who signed up.
create table public.covered_streets (
  business_id uuid not null references public.businesses (id) on delete cascade,
  -- An area on the map and a street in it. The app checks it against the real list.
  street_id text not null
    check (street_id ~ '^[a-z0-9-]{1,60}/[a-z0-9-]{1,100}$'),
  covered_on date not null,
  primary key (business_id, street_id)
);

-- Irvine has 3,658. Stops someone filling the database through the data API.
-- Runs as the signed-in owner, who can only see and count their own rows.
create function public.check_covered_streets_limit() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (select count(*) from public.covered_streets) > 5000 then
    raise exception 'Too many streets';
  end if;
  return null;
end;
$$;

create trigger check_limit after insert on public.covered_streets
  for each statement execute function public.check_covered_streets_limit();

-- All of a business's streets in one value, so it can be read with the business.
-- The data API returns at most 1,000 rows, and an owner can cover more streets.
-- Runs with the caller's own permissions, so row level security still applies.
create function public.street_marks(public.businesses) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(
    jsonb_agg(jsonb_build_object('id', street_id, 'date', covered_on) order by street_id),
    '[]'
  )
  from public.covered_streets
  where business_id = $1.id;
$$;

alter table public.covered_streets enable row level security;

create policy "Owners use their own streets" on public.covered_streets
  for all to authenticated
  using (business_id in (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in (select id from public.businesses where owner_id = (select auth.uid())));

revoke all on public.covered_streets from anon, authenticated, service_role;
grant select, insert, update, delete on public.covered_streets to authenticated;

revoke execute on function
  public.check_covered_streets_limit(),
  public.street_marks(public.businesses)
from public, anon, authenticated, service_role;
grant execute on function public.street_marks(public.businesses) to authenticated;
