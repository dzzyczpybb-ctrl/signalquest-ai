-- Scan codes printed on flyers, and how many times each was scanned each day.
-- Never who scanned: no address, device, cookie or name is stored anywhere.

create table public.scan_links (
  experiment_id uuid primary key,
  business_id uuid not null,
  -- Long and random, so one business's page can't be found from another's.
  token text not null unique check (token ~ '^[A-Za-z0-9_-]{22}$'),
  -- The owner's own line for the flyer and the scan page, such as a phone number.
  contact text not null default '' check (char_length(contact) <= 120),
  created_at timestamptz not null default now(),
  foreign key (experiment_id, business_id)
    references public.experiments (id, business_id) on delete cascade
);
create index scan_links_business_idx on public.scan_links (business_id);

create table public.scan_days (
  experiment_id uuid not null references public.scan_links (experiment_id) on delete cascade,
  day date not null,
  scans integer not null check (scans between 1 and 100000),
  primary key (experiment_id, day)
);

alter table public.scan_links enable row level security;
alter table public.scan_days enable row level security;

create policy "Owners use their own scan codes" on public.scan_links
  for all to authenticated
  using (business_id in (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in (select id from public.businesses where owner_id = (select auth.uid())));

create policy "Owners see their own scan counts" on public.scan_days
  for select to authenticated
  using (experiment_id in (
    select l.experiment_id
    from public.scan_links l
    join public.businesses b on b.id = l.business_id
    where b.owner_id = (select auth.uid())
  ));

-- Owners make a code and change their contact line. Only scans add to counts.
revoke all on public.scan_links, public.scan_days from public, anon, authenticated, service_role;
grant select, insert on public.scan_links to authenticated;
grant update (contact) on public.scan_links to authenticated;
grant select on public.scan_days to authenticated;

-- What the public scan page shows: only what the flyer itself prints.
create function public.scan_page(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'businessName', b.name,
    'serviceType', b.service_type,
    'promoCode', e.promo_code,
    'contact', l.contact,
    'status', e.status,
    'oneTimeCents', e.forecast #> '{economics,oneTime,revenueCents}',
    'recurringCents', e.forecast #> '{economics,recurring,revenuePerCycleCents}',
    'cycle', e.forecast #>> '{economics,recurring,cycle}'
  )
  from public.scan_links l
  join public.experiments e on e.id = l.experiment_id
  join public.businesses b on b.id = l.business_id
  where l.token = p_token;
$$;

-- Adds one scan to today's count, only while the test runs. Returns whether it
-- counted. The day comes from the scanner's own calendar, checked by the app.
create function public.count_scan(p_token text, p_day date) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_experiment uuid;
begin
  if p_day not between (now() at time zone 'utc')::date - 1
                   and (now() at time zone 'utc')::date + 1 then
    return false;
  end if;
  select l.experiment_id into v_experiment
  from public.scan_links l
  join public.experiments e on e.id = l.experiment_id
  where l.token = p_token and e.status = 'running';
  if v_experiment is null then
    return false;
  end if;
  insert into public.scan_days as d (experiment_id, day, scans)
  values (v_experiment, p_day, 1)
  on conflict (experiment_id, day)
    do update set scans = least(d.scans + 1, 100000);
  return true;
end;
$$;

-- Only the app's server calls these, after its own checks and limits.
revoke execute on function public.scan_page(text), public.count_scan(text, date)
  from public, anon, authenticated, service_role;
grant execute on function public.scan_page(text), public.count_scan(text, date)
  to service_role;
