-- Accounts and core data.
--
-- Every table follows the same three rules:
--   1. Row level security limits signed-in owners to their own business.
--   2. Grants list exactly which operations are allowed. Signed-out visitors get none.
--   3. Null means unknown. Money is whole cents.
--
-- Deleting a user deletes their business and everything under it.

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  service_type text not null default '' check (char_length(service_type) <= 80),
  zip text not null default '' check (char_length(zip) <= 10),
  radius_miles numeric check (radius_miles >= 0),

  offers_one_time boolean not null default false,
  one_time_revenue_cents integer check (one_time_revenue_cents >= 0),
  one_time_direct_cost_cents integer check (one_time_direct_cost_cents >= 0),

  offers_recurring boolean not null default false,
  billing_cycle text not null default 'monthly'
    check (billing_cycle in ('weekly', 'biweekly', 'monthly', 'quarterly')),
  recurring_revenue_cents integer check (recurring_revenue_cents >= 0),
  recurring_direct_cost_cents integer check (recurring_direct_cost_cents >= 0),
  expected_retention_months numeric check (expected_retention_months >= 1),
  recurring_share numeric check (recurring_share between 0 and 1),

  budget_cents integer check (budget_cents >= 0),
  capacity_new_customers integer check (capacity_new_customers >= 0),
  loss_limit_cents integer check (loss_limit_cents >= 0),

  -- Unsaved Experiment Lab entries, so an owner can continue on another device.
  lab_candidates jsonb not null default '[]'
    check (
      jsonb_typeof(lab_candidates) = 'array'
      and jsonb_array_length(lab_candidates) <= 3
      and pg_column_size(lab_candidates) <= 8192
    ),
  created_at timestamptz not null default now()
);

create table public.neighborhoods (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  notes text not null default '' check (char_length(notes) <= 500),
  households integer check (households >= 0),
  excluded boolean not null default false,
  created_at timestamptz not null default now(),
  -- Lets experiments prove that their neighborhood belongs to the same business.
  unique (id, business_id)
);
create unique index neighborhoods_name_key
  on public.neighborhoods (business_id, lower(name));

-- Every comparison is kept, exactly as calculated. The newest one is current.
create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  rule_version text not null,
  economics jsonb not null,
  limits jsonb not null,
  candidates jsonb not null,
  result jsonb not null check (pg_column_size(result) <= 65536),
  created_at timestamptz not null default now()
);
create index recommendations_latest_idx
  on public.recommendations (business_id, created_at desc);

create table public.experiments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  neighborhood_id uuid not null,
  neighborhood_name text not null check (char_length(neighborhood_name) <= 80),
  channel text not null check (channel in ('referral', 'flyer', 'digital_ad')),
  promo_code text not null check (char_length(promo_code) between 1 and 20),
  -- Saved when planned. The grants below never allow changing it.
  forecast jsonb not null check (pg_column_size(forecast) <= 65536),
  status text not null default 'planned'
    check (status in ('planned', 'running', 'completed', 'cancelled')),
  start_date date,
  end_date date,
  created_at timestamptz not null default now(),
  unique (id, business_id),
  foreign key (neighborhood_id, business_id)
    references public.neighborhoods (id, business_id),
  check (end_date >= start_date),
  check (
    case status
      when 'planned' then start_date is null and end_date is null
      when 'running' then start_date is not null and end_date is null
      when 'completed' then start_date is not null and end_date is not null
      when 'cancelled' then (start_date is null) = (end_date is null)
    end
  )
);
create unique index experiments_one_active_key
  on public.experiments (business_id) where status in ('planned', 'running');
create index experiments_business_idx on public.experiments (business_id);
create index experiments_neighborhood_idx
  on public.experiments (neighborhood_id, business_id);

create table public.experiment_shifts (
  id uuid primary key default gen_random_uuid(),
  experiment_id uuid not null,
  business_id uuid not null,
  date date not null,
  exposure integer check (exposure >= 0),
  spend_cents integer check (spend_cents >= 0),
  leads integer check (leads >= 0),
  paying_customers integer check (paying_customers >= 0),
  notes text not null default '' check (char_length(notes) <= 300),
  foreign key (experiment_id, business_id)
    references public.experiments (id, business_id) on delete cascade
);
create index experiment_shifts_experiment_idx
  on public.experiment_shifts (experiment_id, business_id);

-- One result per experiment, so submitting twice can't count it twice.
create table public.experiment_results (
  experiment_id uuid primary key,
  business_id uuid not null,
  status text not null default 'draft' check (status in ('draft', 'final')),
  marketing_spend_cents integer check (marketing_spend_cents >= 0),
  extra_costs_cents integer check (extra_costs_cents >= 0),
  exposure integer check (exposure >= 0),
  leads integer check (leads >= 0),
  paying_customers integer check (paying_customers >= 0),
  revenue_cents integer check (revenue_cents >= 0),
  direct_costs_cents integer check (direct_costs_cents >= 0),
  attribution text
    check (attribution in ('promo_code', 'qr', 'asked_customer', 'estimate', 'other')),
  notes text not null default '' check (char_length(notes) <= 500),
  foreign key (experiment_id, business_id)
    references public.experiments (id, business_id) on delete cascade
);
create index experiment_results_experiment_idx
  on public.experiment_results (experiment_id, business_id);

-- Sharing anonymized results is off until the owner turns it on.
create table public.sharing_consent (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  shares_anonymized_results boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Rules that span rows ---------------------------------------------------------

create function public.check_experiment_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'planned' then
      raise exception 'A new experiment must start as planned';
    end if;
    return new;
  end if;

  if (old.status, new.status) not in (
    ('planned', 'running'),
    ('planned', 'cancelled'),
    ('running', 'completed'),
    ('running', 'cancelled')
  ) then
    raise exception 'An experiment can''t go from % to %', old.status, new.status;
  end if;
  if old.start_date is not null and new.start_date is distinct from old.start_date then
    raise exception 'The start date is already set';
  end if;
  if new.status = 'completed' and not exists (
    select 1 from public.experiment_results
    where experiment_id = new.id and status = 'final'
  ) then
    raise exception 'Final results are needed to complete an experiment';
  end if;
  return new;
end;
$$;

create trigger check_change before insert or update on public.experiments
  for each row execute function public.check_experiment_change();

-- Shifts and results can only change while their experiment is running, and a
-- final result never changes.
create function public.check_experiment_is_running() returns trigger
language plpgsql set search_path = '' as $$
declare
  target uuid := case when tg_op = 'DELETE' then old.experiment_id else new.experiment_id end;
  current_status text;
begin
  if tg_op = 'UPDATE' and new.experiment_id <> old.experiment_id then
    raise exception 'This entry belongs to another experiment';
  end if;

  select status into current_status
  from public.experiments where id = target
  for share;

  -- No parent row: the whole experiment is being deleted.
  if tg_op = 'DELETE' and current_status is null then
    return old;
  end if;
  if current_status is distinct from 'running' then
    raise exception 'Results can only change while an experiment is running';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger check_running before insert or update or delete
  on public.experiment_shifts
  for each row execute function public.check_experiment_is_running();
create trigger check_running before insert or update or delete
  on public.experiment_results
  for each row execute function public.check_experiment_is_running();

create function public.keep_final_result() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Final results can''t be changed';
end;
$$;

create trigger keep_final before update on public.experiment_results
  for each row when (old.status = 'final')
  execute function public.keep_final_result();

-- Saves the final result and closes the experiment together, or does neither.
-- Runs with the caller's own permissions, so row level security still applies.
create function public.complete_experiment(
  p_experiment_id uuid,
  p_end_date date,
  p_result jsonb
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_business_id uuid;
begin
  select business_id into v_business_id
  from public.experiments
  where id = p_experiment_id and status = 'running'
  for update;
  if not found then
    raise exception 'That experiment isn''t running';
  end if;

  insert into public.experiment_results as r (
    experiment_id, business_id, status, marketing_spend_cents,
    extra_costs_cents, exposure, leads, paying_customers, revenue_cents,
    direct_costs_cents, attribution, notes
  ) values (
    p_experiment_id, v_business_id, 'final',
    (p_result ->> 'marketing_spend_cents')::integer,
    (p_result ->> 'extra_costs_cents')::integer,
    (p_result ->> 'exposure')::integer,
    (p_result ->> 'leads')::integer,
    (p_result ->> 'paying_customers')::integer,
    (p_result ->> 'revenue_cents')::integer,
    (p_result ->> 'direct_costs_cents')::integer,
    p_result ->> 'attribution',
    coalesce(p_result ->> 'notes', '')
  )
  on conflict (experiment_id) do update set
    status = excluded.status,
    marketing_spend_cents = excluded.marketing_spend_cents,
    extra_costs_cents = excluded.extra_costs_cents,
    exposure = excluded.exposure,
    leads = excluded.leads,
    paying_customers = excluded.paying_customers,
    revenue_cents = excluded.revenue_cents,
    direct_costs_cents = excluded.direct_costs_cents,
    attribution = excluded.attribution,
    notes = excluded.notes;

  update public.experiments
  set status = 'completed', end_date = p_end_date
  where id = p_experiment_id;
end;
$$;

-- Access -----------------------------------------------------------------------

alter table public.businesses enable row level security;
alter table public.neighborhoods enable row level security;
alter table public.recommendations enable row level security;
alter table public.experiments enable row level security;
alter table public.experiment_shifts enable row level security;
alter table public.experiment_results enable row level security;
alter table public.sharing_consent enable row level security;

create policy "Owners use their own business" on public.businesses
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Owners use their own neighborhoods" on public.neighborhoods
  for all to authenticated
  using (business_id in (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in (select id from public.businesses where owner_id = (select auth.uid())));

create policy "Owners use their own recommendations" on public.recommendations
  for all to authenticated
  using (business_id in (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in (select id from public.businesses where owner_id = (select auth.uid())));

create policy "Owners use their own experiments" on public.experiments
  for all to authenticated
  using (business_id in (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in (select id from public.businesses where owner_id = (select auth.uid())));

create policy "Owners use their own shifts" on public.experiment_shifts
  for all to authenticated
  using (business_id in (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in (select id from public.businesses where owner_id = (select auth.uid())));

create policy "Owners use their own results" on public.experiment_results
  for all to authenticated
  using (business_id in (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in (select id from public.businesses where owner_id = (select auth.uid())));

create policy "Owners use their own consent" on public.sharing_consent
  for all to authenticated
  using (business_id in (select id from public.businesses where owner_id = (select auth.uid())))
  with check (business_id in (select id from public.businesses where owner_id = (select auth.uid())));

-- Start from nothing, then allow only what the app does. The secret key gets no
-- table access either: it is used only to delete accounts.
revoke all on
  public.businesses, public.neighborhoods, public.recommendations,
  public.experiments, public.experiment_shifts, public.experiment_results,
  public.sharing_consent
from anon, authenticated, service_role;

grant select, insert, update, delete on public.businesses to authenticated;
grant select, insert, update on public.neighborhoods to authenticated;
grant select, insert on public.recommendations to authenticated;
grant select, insert on public.experiments to authenticated;
grant update (status, start_date, end_date) on public.experiments to authenticated;
grant select, insert, update, delete on public.experiment_shifts to authenticated;
grant select, insert, update on public.experiment_results to authenticated;
grant select, insert, update on public.sharing_consent to authenticated;

revoke execute on function
  public.check_experiment_change(),
  public.check_experiment_is_running(),
  public.keep_final_result(),
  public.complete_experiment(uuid, date, jsonb)
from public, anon, authenticated, service_role;
grant execute on function public.complete_experiment(uuid, date, jsonb) to authenticated;
