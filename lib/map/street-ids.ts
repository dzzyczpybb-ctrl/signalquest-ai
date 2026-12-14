import streets from "./irvine-street-ids.json";

// Only the server needs this list, so it is kept out of files sent to browsers.

const known = new Set(
  Object.entries(streets).flatMap(([areaId, names]) =>
    names.map((name) => `${areaId}/${name}`),
  ),
);

export const isStreet = (id: string): boolean => known.has(id);
