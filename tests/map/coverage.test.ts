import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lawnCareSeed } from "@/lib/demo/lawn-care";
import { trashCanSeed } from "@/lib/demo/trash-can";
import { chooseZone, coverageOf } from "@/lib/map/coverage";
import { irvine } from "@/lib/map/irvine";
import { isMapZone, mapPlace, mapZones, nearby } from "@/lib/map/zones";
import { changeSchema } from "@/lib/workspace/changes";
import { workspaceReducer } from "@/lib/workspace/reducer";
import {
  workspaceSchema,
  type Experiment,
  type Shift,
  type Workspace,
} from "@/lib/workspace/types";

const { zones } = irvine;
const woodbridge = zones.find(({ name }) => name === "Woodbridge")!;
const empty: Workspace = {
  ...trashCanSeed,
  neighborhoods: [],
  candidates: [],
  experiments: [],
};
let count = 0;
const newId = () => `area-${++count}`;

const choose = (state: Workspace, zone = woodbridge) =>
  workspaceReducer(state, {
    type: "saveNeighborhood",
    neighborhood: chooseZone(state, zone, newId),
  });

const shift = (exposure: number | null): Shift => ({
  id: newId(),
  date: "2026-12-01",
  exposure,
  spendCents: null,
  leads: 1,
  payingCustomers: null,
  notes: "",
});

const finished = lawnCareSeed.experiments.find(
  ({ status }) => status === "completed",
)!;

function withTest(state: Workspace, change: Partial<Experiment>): Workspace {
  const test: Experiment = {
    ...finished,
    id: newId(),
    channel: "flyer",
    neighborhoodId: state.neighborhoods[0].id,
    shifts: [],
    ...change,
  };
  return { ...state, experiments: [...state.experiments, test] };
}

const at = (state: Workspace) =>
  coverageOf(state, zones).find(({ zone }) => zone.id === woodbridge.id)!;

describe("the Irvine map", () => {
  it("has every home counted once", () => {
    expect(zones).toHaveLength(34);
    expect(new Set(zones.map(({ id }) => id)).size).toBe(34);
    expect(new Set(zones.map(({ name }) => name)).size).toBe(34);
    expect(zones.reduce((sum, { homes }) => sum + homes, 0)).toBe(
      irvine.totalHomes,
    );
  });

  it("draws exactly the neighborhoods in the list", () => {
    const drawn = JSON.parse(
      readFileSync("public/map/irvine-zones.geojson", "utf8"),
    ) as { features: { properties: { id: string } }[] };
    expect(drawn.features.map(({ properties }) => properties.id)).toEqual(
      mapZones.map(({ id }) => id),
    );
  });
});

describe("areas outside Irvine", () => {
  it("adds Greenwood in Tustin, apart from Irvine's own areas", () => {
    expect(nearby.city).toBe("Tustin");
    expect(nearby.zones.map(({ id, name }) => [id, name])).toEqual([
      ["tustin-ca-greenwood", "Greenwood (Tustin)"],
    ]);
    expect(mapZones).toHaveLength(irvine.zones.length + nearby.zones.length);
    expect(new Set(mapZones.map(({ id }) => id)).size).toBe(mapZones.length);
    expect(mapPlace).toBe("Irvine, plus 1 Tustin area");
  });

  it("lets an account link to them, and nothing made up", () => {
    expect(isMapZone("tustin-ca-greenwood")).toBe(true);
    expect(isMapZone("irvine-ca-woodbridge")).toBe(true);
    expect(isMapZone("tustin-ca-somewhere")).toBe(false);
  });
});

describe("coverage", () => {
  it("starts with nothing chosen or reached", () => {
    expect(at(empty)).toMatchObject({
      status: "none",
      isChosen: false,
      homesReached: null,
      share: null,
    });
  });

  it("moves from chosen, to testing, to marketed", () => {
    const chosen = choose(empty);
    expect(at(chosen).status).toBe("chosen");
    expect(at(withTest(chosen, { status: "planned", result: null })).status).toBe("testing");
    expect(at(withTest(chosen, { status: "running", result: null })).status).toBe("testing");
    expect(at(withTest(chosen, {}))).toMatchObject({ status: "marketed", pastTests: 1 });
  });

  it("only counts a cancelled test if some marketing was logged", () => {
    const chosen = choose(empty);
    const cancelled = { status: "cancelled", result: null } as const;
    expect(at(withTest(chosen, cancelled)).status).toBe("chosen");
    expect(at(withTest(chosen, { ...cancelled, shifts: [shift(40)] }))).toMatchObject({
      status: "marketed",
      homesReached: 40,
    });
  });

  it("uses the final number once there is one, and shifts until then", () => {
    const shifts = [shift(40), shift(60), shift(null)];
    const chosen = choose(empty);
    expect(at(withTest(chosen, { status: "running", shifts, result: null })).homesReached).toBe(100);
    const final = { ...finished.result!, exposure: 120, status: "final" as const };
    expect(at(withTest(chosen, { shifts, result: final })).homesReached).toBe(120);
  });

  it("keeps an unknown number unknown", () => {
    const final = { ...finished.result!, exposure: null, status: "final" as const };
    expect(at(withTest(choose(empty), { result: final }))).toMatchObject({
      status: "marketed",
      homesReached: null,
      share: null,
    });
  });

  it("doesn't count referral offers or ads as homes", () => {
    const final = { ...finished.result!, exposure: 25, status: "final" as const };
    for (const channel of ["referral", "digital_ad"] as const)
      expect(at(withTest(choose(empty), { channel, result: final })).homesReached).toBeNull();
  });

  it("never shows more than all the homes, or divides by none", () => {
    const final = { ...finished.result!, exposure: 1_000_000, status: "final" as const };
    expect(at(withTest(choose(empty), { result: final })).share).toBe(1);

    const noHomes = zones.find(({ homes }) => homes === 0)!;
    const state = withTest(choose(empty, noHomes), { result: final });
    const coverage = coverageOf(state, zones).find(({ zone }) => zone === noHomes)!;
    expect(coverage.share).toBeNull();
  });

  it("still shows past marketing after the owner stops using an area", () => {
    const state = withTest(choose(empty), {});
    const stopped = {
      ...state,
      neighborhoods: [{ ...state.neighborhoods[0], excluded: true }],
    };
    expect(at(stopped)).toMatchObject({ status: "marketed", isChosen: false });
  });
});

describe("choosing an area on the map", () => {
  it("links an area typed in by hand instead of adding a second one", () => {
    const typed = {
      id: "typed",
      name: "woodbridge",
      notes: "Busy on Tuesdays",
      households: 500,
      excluded: true,
      mapZoneId: null,
    };
    const state = choose({ ...empty, neighborhoods: [typed] });
    expect(state.neighborhoods).toEqual([
      { ...typed, excluded: false, mapZoneId: woodbridge.id },
    ]);
  });

  it("brings back an area that was renamed and stopped", () => {
    const renamed = {
      ...chooseZone(empty, woodbridge, newId),
      name: "The lakes",
      excluded: true,
    };
    expect(choose({ ...empty, neighborhoods: [renamed] }).neighborhoods).toEqual([
      { ...renamed, excluded: false },
    ]);
  });

  it("won't link two areas to one place", () => {
    const state = choose(empty);
    const second = { ...state.neighborhoods[0], id: "other", name: "Other" };
    expect(
      workspaceReducer(state, { type: "saveNeighborhood", neighborhood: second }),
    ).toBe(state);
  });

  it("handles all of Irvine at once", () => {
    const all = zones.reduce((state, zone) => choose(state, zone), empty);
    expect(all.neighborhoods).toHaveLength(34);
    const busy = all.neighborhoods.reduce(
      (state, { id }) =>
        Array.from({ length: 30 }).reduce<Workspace>(
          (next) => withTest(next, { neighborhoodId: id, shifts: [shift(10)] }),
          state,
        ),
      all,
    );
    expect(busy.experiments).toHaveLength(1020);
    const started = performance.now();
    const coverage = coverageOf(busy, zones);
    expect(performance.now() - started).toBeLessThan(200);
    expect(coverage.every(({ pastTests }) => pastTests === 30)).toBe(true);
    expect(workspaceSchema.safeParse(busy).success).toBe(true);
  });
});

describe("saving a map area to an account", () => {
  const save = (mapZoneId: unknown) =>
    changeSchema.safeParse({
      type: "saveNeighborhood",
      neighborhood: {
        id: crypto.randomUUID(),
        name: "Woodbridge",
        notes: "",
        households: 1,
        excluded: false,
        mapZoneId,
      },
    }).success;

  it("accepts real places and typed areas only", () => {
    expect(save(woodbridge.id)).toBe(true);
    expect(save(null)).toBe(true);
    expect(save(undefined)).toBe(true);
    expect(save("somewhere-else")).toBe(false);
    expect(save("'; drop table neighborhoods; --")).toBe(false);
  });
});
