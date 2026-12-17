import { irvine, type MapZone } from "./irvine";
import tustin from "./tustin-zones.json";

/**
 * Areas outside Irvine, added one by one. Made by scripts/build-tustin-areas.py,
 * which explains where each edge comes from.
 */
export const nearby = tustin as unknown as {
  city: string;
  zones: MapZone[];
};

/** Every area drawn on the map: all of Irvine, then the extra ones. */
export const mapZones: MapZone[] = [...irvine.zones, ...nearby.zones];

/** What the map covers, in words. */
export const mapPlace = nearby.zones.length
  ? `Irvine, plus ${nearby.zones.length} ${nearby.city} area${nearby.zones.length === 1 ? "" : "s"}`
  : irvine.city;

const zoneIds = new Set(mapZones.map(({ id }) => id));

export const isMapZone = (id: string): boolean => zoneIds.has(id);
