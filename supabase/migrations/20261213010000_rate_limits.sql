-- Counts recent attempts, so nobody can guess passwords or flood the app.
-- It sits in its own schema, which the data API doesn't serve.
create schema private;
revoke all on schema private from public, anon, authenticated, service_role;

create table private.rate_limits (
  -- What was tried, and a scrambled form of who tried. Never an address.
  key text primary key check (length(key) <= 120),
  hits integer not null,
  resets_at timestamptz not null
);
create index rate_limits_resets_at on private.rate_limits (resets_at);
alter table private.rate_limits enable row level security;
revoke all on private.rate_limits from public, anon, authenticated, service_role;

-- Counts one attempt and says whether it is within the limit.
create function public.take_attempt(p_key text, p_limit integer, p_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_allowed boolean;
begin
  insert into private.rate_limits as l (key, hits, resets_at)
  values (p_key, 1, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set
    hits = case when l.resets_at <= now() then 1 else least(l.hits, p_limit) + 1 end,
    resets_at = case when l.resets_at <= now() then excluded.resets_at else l.resets_at end
  returning l.hits <= p_limit into is_allowed;

  -- Clears old rows a few at a time, skipping any that are in use.
  delete from private.rate_limits where key in (
    select key from private.rate_limits
    where resets_at < now() and key <> p_key
    limit 20
    for update skip locked
  );
  return is_allowed;
end;
$$;

-- Only our server may count. Otherwise anyone could use up someone else's tries.
revoke execute on function public.take_attempt(text, integer, integer)
from public, anon, authenticated;
grant execute on function public.take_attempt(text, integer, integer) to service_role;

-- Supabase added this helper to the project. It runs by itself when a table is
-- created, so nobody needs to call it. Other projects may not have it.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable()
    from public, anon, authenticated, service_role;
  end if;
end;
$$;
