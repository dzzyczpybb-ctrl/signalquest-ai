import data from "./irvine-zones.json";

/** A neighborhood drawn on the map. Homes are counted in the 2020 Census. */
export interface MapZone {
  id: string;
  name: string;
  homes: number;
  center: [longitude: number, latitude: number];
  bounds: [west: number, south: number, east: number, north: number];
}

/** Made by scripts/build-irvine-map.py, which explains where it comes from. */
export const irvine = data as unknown as {
  city: string;
  totalHomes: number;
  bounds: MapZone["bounds"];
  zones: MapZone[];
};

const zoneIds = new Set(irvine.zones.map(({ id }) => id));

export const isMapZone = (id: string): boolean => zoneIds.has(id);
