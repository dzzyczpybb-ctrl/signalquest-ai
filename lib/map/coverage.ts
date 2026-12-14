import { knownTotal } from "@/lib/workspace/selectors";
import type {
  Experiment,
  Neighborhood,
  Workspace,
} from "@/lib/workspace/types";
import type { MapZone } from "./irvine";
import { streetsIn, type StreetCount } from "./streets";

/**
 * none: never marketed to, and not chosen. chosen: picked by the owner, nothing
 * done yet. testing: a test is planned or running. marketed: marketing happened.
 */
export type CoverageStatus = "none" | "chosen" | "testing" | "marketed";

export interface ZoneCoverage {
  zone: MapZone;
  status: CoverageStatus;
  /** The owner wants to use this area. Past marketing still shows if they don't. */
  isChosen: boolean;
  /** Finished or cancelled tests that did some marketing here. */
  pastTests: number;
  /**
   * Homes reached by flyers, as logged. The same home can be counted more than
   * once. Null when no number was logged.
   */
  homesReached: number | null;
  /** Share of the 2020 homes, at most 1. Null if either number is unknown. */
  share: number | null;
  /** Streets marked as covered. */
  streets: StreetCount;
  area: Neighborhood | undefined;
}

/** Homes a test reached: the final number if there is one, otherwise its shifts. */
function homesReachedBy({
  channel,
  result,
  shifts,
}: Experiment): number | null {
  // Referral offers and ad views aren't homes.
  if (channel !== "flyer") return null;
  if (result?.status === "final") return result.exposure;
  return knownTotal(shifts.map(({ exposure }) => exposure)).total;
}

const didMarketing = ({ status, shifts }: Experiment) =>
  status === "completed" || shifts.length > 0;

export function coverageOf(state: Workspace, zones: MapZone[]): ZoneCoverage[] {
  return zones.map((zone) => {
    const area = state.neighborhoods.find(
      ({ mapZoneId }) => mapZoneId === zone.id,
    );
    const tests = area
      ? state.experiments.filter(
          ({ neighborhoodId }) => neighborhoodId === area.id,
        )
      : [];
    const isTesting = tests.some(
      ({ status }) => status === "planned" || status === "running",
    );
    const pastTests = tests.filter(
      (test) =>
        (test.status === "completed" || test.status === "cancelled") &&
        didMarketing(test),
    ).length;
    const homesReached = knownTotal(tests.map(homesReachedBy)).total;
    const isChosen = area !== undefined && !area.excluded;
    return {
      zone,
      area,
      isChosen,
      pastTests,
      homesReached,
      streets: streetsIn(state, zone.id),
      share:
        homesReached === null || zone.homes === 0
          ? null
          : Math.min(homesReached / zone.homes, 1),
      status: isTesting
        ? "testing"
        : pastTests > 0
          ? "marketed"
          : isChosen
            ? "chosen"
            : "none",
    };
  });
}

/**
 * The area to save when the owner picks a zone. Reuses one they already have,
 * including one they typed in with the same name, so nothing is lost.
 */
export function chooseZone(
  state: Workspace,
  zone: MapZone,
  newId: () => string,
): Neighborhood {
  const existing =
    state.neighborhoods.find(({ mapZoneId }) => mapZoneId === zone.id) ??
    state.neighborhoods.find(
      ({ name, mapZoneId }) =>
        mapZoneId === null && name.toLowerCase() === zone.name.toLowerCase(),
    );
  if (existing)
    return {
      ...existing,
      mapZoneId: zone.id,
      households: existing.households ?? zone.homes,
      excluded: false,
    };

  // An area on the map may have been renamed to this zone's name.
  const isTaken = state.neighborhoods.some(
    ({ name }) => name.toLowerCase() === zone.name.toLowerCase(),
  );
  return {
    id: newId(),
    name: isTaken ? `${zone.name} (map)` : zone.name,
    notes: "",
    households: zone.homes,
    excluded: false,
    mapZoneId: zone.id,
  };
}
