import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createDemoStore } from "@/lib/demo/store";
import { trashCanSeed } from "@/lib/demo/trash-can";
import { coverageOf } from "@/lib/map/coverage";
import { fillFromLeft } from "@/lib/map/fill";
import { irvine } from "@/lib/map/irvine";
import counts from "@/lib/map/irvine-streets.json";
import { areaOfStreet, streetsIn, type StreetShapes } from "@/lib/map/streets";
import { changeSchema } from "@/lib/workspace/changes";
import { workspaceReducer } from "@/lib/workspace/reducer";
import { workspaceSchema, type Workspace } from "@/lib/workspace/types";

const woodbridge = "irvine-ca-woodbridge";
const streetsOf = (areaId: string): StreetShapes =>
  JSON.parse(readFileSync(`public/map/streets/${areaId}.geojson`, "utf8"));
const ids = streetsOf(woodbridge).features.map(
  ({ properties }) => properties.id,
);

const mark = (state: Workspace, marked: string[], date: string | null) =>
  workspaceReducer(state, { type: "markStreets", ids: marked, date });

describe("the street files", () => {
  it("cover every area, with the right counts and ids", () => {
    expect(Object.keys(counts).sort()).toEqual(
      irvine.zones.map(({ id }) => id).sort(),
    );
    expect(readdirSync("public/map/streets")).toHaveLength(irvine.zones.length);
    for (const [areaId, total] of Object.entries(counts)) {
      const { features } = streetsOf(areaId);
      expect(features, areaId).toHaveLength(total);
      expect(
        new Set(features.map(({ properties }) => properties.id)).size,
      ).toBe(total);
      for (const { properties } of features) {
        expect(areaOfStreet(properties.id)).toBe(areaId);
        expect(Object.keys(properties).sort()).toEqual(["id", "name"]);
      }
    }
  });
});

describe("marking streets", () => {
  it("counts them in their own area and clears them again", () => {
    let state = mark(trashCanSeed, ids.slice(0, 3), "2026-12-10");
    expect(streetsIn(state, woodbridge)).toEqual({
      covered: 3,
      total: counts[woodbridge],
    });
    expect(streetsIn(state, "irvine-ca-northwood")?.covered).toBe(0);
    state = mark(state, [ids[0]], null);
    expect(streetsIn(state, woodbridge)?.covered).toBe(2);
    expect(workspaceSchema.safeParse(state).success).toBe(true);
  });

  it("keeps one mark per street, with the latest day", () => {
    let state = mark(trashCanSeed, [ids[0], ids[0]], "2026-12-10");
    state = mark(state, [ids[0]], "2026-12-01");
    expect(state.streets).toEqual([{ id: ids[0], date: "2026-12-10" }]);
    state = mark(state, [ids[0]], "2026-12-12");
    expect(state.streets).toEqual([{ id: ids[0], date: "2026-12-12" }]);
  });

  it("changes nothing else: not areas, rankings, tests or money", () => {
    const state = mark(trashCanSeed, ids, "2026-12-10");
    expect({ ...state, streets: [] }).toEqual(trashCanSeed);
    const plain = (workspace: Workspace) =>
      coverageOf(workspace, irvine.zones).map((item) => ({
        ...item,
        streets: null,
      }));
    expect(plain(state)).toEqual(plain(trashCanSeed));
  });
});

describe("where streets are kept", () => {
  const storageWith = (workspace: object) => {
    const items = new Map([["signalquest-demo:a", JSON.stringify(workspace)]]);
    return {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, text: string) => void items.set(key, text),
      removeItem: (key: string) => void items.delete(key),
    };
  };

  it("opens demos saved before streets existed", () => {
    const old = { ...trashCanSeed, candidates: [], streets: undefined };
    const store = createDemoStore("a", trashCanSeed, storageWith(old));
    expect(store.getSnapshot().workspace).toMatchObject({
      candidates: [],
      streets: [],
    });
  });

  it("takes only real streets and past days into accounts", () => {
    const accepts = (marked: string[], date: string | null) =>
      changeSchema.safeParse({ type: "markStreets", ids: marked, date }).success;
    const everyArea = Object.keys(counts).map((areaId) =>
      streetsOf(areaId).features.map(({ properties }) => properties.id),
    );
    // A whole area can be marked in one shift.
    for (const all of everyArea) expect(accepts(all, "2026-12-10")).toBe(true);
    expect(accepts(ids.slice(0, 100), null)).toBe(true);
    expect(accepts(ids.slice(0, 101), null)).toBe(false);
    expect(accepts([], "2026-12-10")).toBe(false);
    expect(accepts([`${woodbridge}/pats-house`], "2026-12-10")).toBe(false);
    expect(accepts([ids[0]], "2999-01-01")).toBe(false);
  });
});

describe("filling a block", () => {
  const square = [
    [
      [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
      ],
    ],
  ];
  const widest = (shape: ReturnType<typeof fillFromLeft>) =>
    Math.max(...shape.flat(2).map(([x]) => x));

  it("draws the covered share of the area", () => {
    expect(fillFromLeft(square, 0)).toEqual([]);
    expect(fillFromLeft(square, 1)).toBe(square);
    expect(widest(fillFromLeft(square, 0.25))).toBeCloseTo(2.5);
  });

  it("allows for holes and several parts", () => {
    const hole = [
      [0, 0],
      [5, 0],
      [5, 10],
      [0, 10],
    ];
    expect(widest(fillFromLeft([[square[0][0], hole]], 0.5))).toBeCloseTo(7.5);
    const apart = [
      ...square,
      [
        [
          [20, 0],
          [30, 0],
          [30, 10],
          [20, 10],
        ],
      ],
    ];
    expect(widest(fillFromLeft(apart, 0.75))).toBeCloseTo(25);
  });
});
