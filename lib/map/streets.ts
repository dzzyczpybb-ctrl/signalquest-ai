import type { FeatureCollection, MultiLineString, LineString } from "geojson";
import type { Workspace } from "@/lib/workspace/types";
import counts from "./irvine-streets.json";

/** Made by scripts/build-irvine-streets.py, which says what is left out. */
const totals: Record<string, number> = counts;

/** A street's id starts with the id of its area. */
export type StreetShapes = FeatureCollection<
  LineString | MultiLineString,
  { id: string; name: string }
>;

export const areaOfStreet = (streetId: string) => streetId.split("/")[0];

export interface StreetCount {
  covered: number;
  total: number;
}

/** Streets covered in one area. Null where streets aren't tracked. */
export function streetsIn(
  { streets }: Workspace,
  areaId: string,
): StreetCount | null {
  if (!streets || !totals[areaId]) return null;
  const covered = streets.filter(
    ({ id }) => areaOfStreet(id) === areaId,
  ).length;
  return { covered: Math.min(covered, totals[areaId]), total: totals[areaId] };
}

const loaded = new Map<string, Promise<StreetShapes>>();

/** The streets in one area. Fetched once per visit, unless it fails. */
export function loadStreets(areaId: string): Promise<StreetShapes> {
  let shapes = loaded.get(areaId);
  if (!shapes) {
    shapes = fetch(`/map/streets/${areaId}.geojson`).then((response) => {
      if (!response.ok) throw new Error("The streets didn't load");
      return response.json();
    });
    shapes.catch(() => loaded.delete(areaId));
    loaded.set(areaId, shapes);
  }
  return shapes;
}
