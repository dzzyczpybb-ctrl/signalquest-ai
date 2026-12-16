-- Changes from the mentor's review of the calculation rules, 2026-12-16.

-- How many months of contribution the ranking counts: 1 (the 30-day default)
-- or 3, for owners with recurring customers.
alter table public.businesses
  add column ranking_months smallint not null default 1
    check (ranking_months in (1, 3));

-- For a test finished before its 30 days: true when the owner confirmed no more
-- customers could still come from it. Only then does it count toward learning.
-- Null when the test ran its full period or the question wasn't asked.
alter table public.experiment_results
  add column ended_early_confirmed boolean;

-- The same as before, plus the new answer. Replacing the function keeps its grants.
create or replace function public.complete_experiment(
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
    direct_costs_cents, attribution, notes, ended_early_confirmed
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
    coalesce(p_result ->> 'notes', ''),
    (p_result ->> 'ended_early_confirmed')::boolean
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
    notes = excluded.notes,
    ended_early_confirmed = excluded.ended_early_confirmed;

  update public.experiments
  set status = 'completed', end_date = p_end_date
  where id = p_experiment_id;
end;
$$;
