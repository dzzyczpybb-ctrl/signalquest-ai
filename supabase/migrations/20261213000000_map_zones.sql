-- Links an area to a neighborhood drawn on the map. Null for areas typed in by hand.
alter table public.neighborhoods
  add column map_zone_id text check (map_zone_id ~ '^[a-z0-9-]{1,60}$');

create unique index neighborhoods_map_zone_key
  on public.neighborhoods (business_id, map_zone_id);
