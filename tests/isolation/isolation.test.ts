import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  fromBusiness,
  fromCandidates,
  fromComparison,
  fromNeighborhood,
  fromPlan,
  fromResult,
  fromShift,
  fromStreet,
  toWorkspace,
} from "@/lib/dal/rows";
import type { Database } from "@/lib/supabase/database.types";
import { chooseZone, coverageOf } from "@/lib/map/coverage";
import { irvine } from "@/lib/map/irvine";
import streetIds from "@/lib/map/irvine-street-ids.json";
import { MOST_AT_ONCE } from "@/lib/workspace/account-store";
import { workspaceReducer } from "@/lib/workspace/reducer";
import { comparisonIsStale } from "@/lib/workspace/selectors";
import type { ExperimentResult, Workspace } from "@/lib/workspace/types";

/**
 * Two made-up owners in the development database, each trying to reach the
 * other's data. Both are deleted at the end.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secret = process.env.SUPABASE_SECRET_KEY!;

type Db = SupabaseClient<Database>;
const connect = (key: string): Db =>
  createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      storageKey: randomUUID(),
    },
  });

const admin = connect(secret);
const visitor = connect(publishable);

const TODAY = new Date().toISOString().slice(0, 10);
const DENIED = "42501";
const ALL_STREETS = Object.entries(streetIds).flatMap(([area, names]) =>
  names.map((name) => `${area}/${name}`),
);
const TABLES = [
  "businesses",
  "neighborhoods",
  "recommendations",
  "experiments",
  "experiment_shifts",
  "experiment_results",
  "sharing_consent",
  "covered_streets",
] as const;
type Table = (typeof TABLES)[number];

/** The column that identifies a row, for tables where it isn't `id`. */
const keyOf = (table: Table) =>
  table === "experiment_results"
    ? "experiment_id"
    : table === "sharing_consent"
      ? "business_id"
      : table === "covered_streets"
        ? "street_id"
        : "id";

/** A harmless change to each table, to see whether it is let through. */
const CHANGE: Record<Table, object> = {
  businesses: { name: "Taken over" },
  neighborhoods: { name: "Taken over" },
  recommendations: { rule_version: "0" },
  experiments: { status: "cancelled" },
  experiment_shifts: { notes: "Taken over" },
  experiment_results: { notes: "Taken over" },
  sharing_consent: { shares_anonymized_results: true },
  covered_streets: { covered_on: "2020-01-01" },
};

/**
 * The other owner's row, altered so that the owner is the only thing wrong with
 * it. Otherwise another rule could turn it down first and hide a gap.
 */
function forgery(table: Table, row: Record<string, unknown>, me: Owner) {
  const copy = { ...row };
  if ("id" in copy) copy.id = randomUUID();
  if (table === "experiments")
    Object.assign(copy, { status: "planned", start_date: null, end_date: null });
  if (table === "experiment_shifts" || table === "experiment_results")
    copy.experiment_id = me.experimentId;
  return copy;
}

interface Owner {
  userId: string;
  db: Db;
  businessId: string;
  areaId: string;
  experimentId: string;
  /** One row's key in every table. */
  keys: Record<Table, string>;
}

const created: string[] = [];

async function must<T>(request: PromiseLike<{ data: T; error: unknown }>) {
  const { data, error } = await request;
  expect(error).toBeNull();
  return data;
}

async function signUp(): Promise<{ userId: string; db: Db }> {
  const email = `isolation-${randomUUID()}@example.com`;
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  created.push(data.user.id);
  const db = connect(publishable);
  const { error: signInError } = await db.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError) throw signInError;
  return { userId: data.user.id, db };
}

const read = async (db: Db, businessId: string): Promise<Workspace> =>
  toWorkspace(
    (await must(
      db
        .from("businesses")
        .select(
          "*, street_marks, neighborhoods(*), recommendations(*), experiments(*, experiment_shifts(*), experiment_results(*))",
        )
        .eq("id", businessId)
        .single(),
    ))!,
  );

const RESULT: ExperimentResult = {
  status: "draft",
  marketingSpendCents: 4000,
  extraCostsCents: 0,
  exposure: 100,
  leads: null,
  payingCustomers: 3,
  revenueCents: 12000,
  directCostsCents: null,
  attribution: "promo_code",
  notes: "",
  endedEarlyConfirmed: null,
};

/** Puts a running test and one row in every table, the way the app would. */
async function setUpOwner(streetId: string): Promise<Owner> {
  const { userId, db } = await signUp();
  const { id: businessId } = (await must(
    db.from("businesses").insert({ name: "Made-up business" }).select("id").single(),
  ))!;
  const areaId = randomUUID();
  const candidateId = randomUUID();
  const experimentId = randomUUID();

  let state = await read(db, businessId);
  state = workspaceReducer(state, {
    type: "saveBusiness",
    business: {
      ...state.business,
      economics: {
        oneTime: { revenueCents: 4000, directCostCents: 500 },
        recurring: null,
        recurringShare: null,
      },
      limits: { budgetCents: 20000, capacityNewCustomers: 20, lossLimitCents: null },
    },
  });
  state = workspaceReducer(state, {
    type: "saveNeighborhood",
    neighborhood: { id: areaId, name: "Zone A", notes: "", households: null, excluded: false, mapZoneId: null },
  });
  state = workspaceReducer(state, {
    type: "setCandidates",
    candidates: [
      {
        id: candidateId,
        channel: "flyer",
        neighborhoodId: areaId,
        marketingSpendCents: 4000,
        extraCostsCents: 1000,
        customers: { low: 1, base: 3, high: 5 },
        plannedExposure: 100,
        ownEstimate: null,
      },
    ],
  });
  state = workspaceReducer(state, { type: "compare", at: new Date().toISOString() });
  state = workspaceReducer(state, {
    type: "savePlan",
    candidateId,
    experimentId,
    promoCode: "ZONEA-7KD",
    at: new Date().toISOString(),
  });

  await must(db.from("businesses").update(fromBusiness(state.business)).eq("id", businessId));
  await must(db.from("businesses").update(fromCandidates(state.candidates)).eq("id", businessId));
  await must(db.from("neighborhoods").insert(fromNeighborhood(businessId, state.neighborhoods[0])));
  const recommendation = (await must(
    db.from("recommendations").insert(fromComparison(businessId, state.comparison!)).select("id").single(),
  ))!;
  await must(db.from("experiments").insert(fromPlan(businessId, state.experiments[0])));
  await must(
    db.from("experiments").update({ status: "running", start_date: TODAY }).eq("id", experimentId),
  );
  const shiftId = randomUUID();
  await must(
    db.from("experiment_shifts").insert(
      fromShift(businessId, experimentId, {
        id: shiftId,
        date: TODAY,
        exposure: 50,
        spendCents: null,
        leads: 2,
        payingCustomers: 1,
        notes: "",
      }),
    ),
  );
  await must(
    db.from("experiment_results").insert({
      experiment_id: experimentId,
      business_id: businessId,
      ...fromResult(RESULT),
    }),
  );
  await must(db.from("sharing_consent").insert({ business_id: businessId }));
  await must(
    db.from("covered_streets").insert(fromStreet(businessId, { id: streetId, date: TODAY })),
  );

  return {
    userId,
    db,
    businessId,
    areaId,
    experimentId,
    keys: {
      businesses: businessId,
      neighborhoods: areaId,
      recommendations: recommendation.id,
      experiments: experimentId,
      experiment_shifts: shiftId,
      experiment_results: experimentId,
      sharing_consent: businessId,
      covered_streets: streetId,
    },
  };
}

// The table name varies, which the typed client can't follow.
const open = (db: Db, table: Table) =>
  (db as unknown as SupabaseClient).from(table);

const ownRow = async (owner: Owner, table: Table) =>
  (
    await must(
      open(owner.db, table).select("*").eq(keyOf(table), owner.keys[table]).single(),
    )
  ) as Record<string, unknown>;

let a: Owner;
let b: Owner;

beforeAll(async () => {
  a = await setUpOwner(ALL_STREETS[0]);
  b = await setUpOwner(ALL_STREETS[1]);
});

afterAll(async () => {
  for (const id of created) await admin.auth.admin.deleteUser(id);
});

describe.each(TABLES)("%s", (table) => {
  it("lets each owner see only their own rows", async () => {
    for (const owner of [a, b]) {
      const rows = (await must(open(owner.db, table).select("*"))) as Record<string, unknown>[];
      expect(rows.map((row) => row[keyOf(table)])).toEqual([owner.keys[table]]);
    }
  });

  it.each([
    ["owner A", () => a, () => b],
    ["owner B", () => b, () => a],
  ])("stops %s reading, changing, deleting or adding to the other's", async (_, me, other) => {
    const { db } = me();
    const key = keyOf(table);
    const target = other().keys[table];
    const before = await ownRow(other(), table);

    expect(await must(open(db, table).select("*").eq(key, target))).toEqual([]);

    const update = await open(db, table).update(CHANGE[table]).eq(key, target).select();
    expect(update.error?.code === DENIED || update.data?.length === 0).toBe(true);
    const removal = await open(db, table).delete().eq(key, target).select();
    expect(removal.error?.code === DENIED || removal.data?.length === 0).toBe(true);

    const forged = await open(db, table).insert(forgery(table, before, me()));
    expect(forged.error?.code).toBe(DENIED);
    const copied = await open(db, table).insert(before);
    expect(copied.error).not.toBeNull();
    const overwrite = await open(db, table).upsert({ ...before, ...CHANGE[table] });
    expect(overwrite.error).not.toBeNull();

    expect(await ownRow(other(), table)).toEqual(before);
  });

  it.each([
    ["signed-out visitors", visitor],
    ["the secret key", admin],
  ])("gives %s no access", async (_, db) => {
    const key = keyOf(table);
    const target = a.keys[table];
    const copy = await ownRow(a, table);
    const attempts = await Promise.all([
      open(db, table).select("*"),
      open(db, table).insert(copy),
      open(db, table).update(CHANGE[table]).eq(key, target),
      open(db, table).delete().eq(key, target),
    ]);
    expect(attempts.map(({ error }) => error?.code)).toEqual([DENIED, DENIED, DENIED, DENIED]);
  });
});

describe("links between businesses", () => {
  it("won't hand a row to another business", async () => {
    const { error } = await a.db
      .from("neighborhoods")
      .update({ business_id: b.businessId })
      .eq("id", a.areaId);
    expect(error?.code).toBe(DENIED);
  });

  it("won't give a business to another owner", async () => {
    const { error } = await a.db
      .from("businesses")
      .update({ owner_id: b.userId })
      .eq("id", a.businessId);
    expect(error?.code).toBe(DENIED);
  });

  it("won't plan a test in another business's area", async () => {
    const { experiments } = await read(a.db, a.businessId);
    const { error } = await a.db.from("experiments").insert({
      ...fromPlan(a.businessId, experiments[0]),
      id: randomUUID(),
      neighborhood_id: b.areaId,
    });
    expect(error).not.toBeNull();
  });

  it("won't show one owner's streets to another, even when asked by name", async () => {
    const ask = (db: Db) =>
      (db as unknown as SupabaseClient).rpc("street_marks", { "": { id: a.businessId } });
    for (const db of [b.db, visitor, admin]) {
      const { data } = await ask(db);
      expect(JSON.stringify(data ?? "")).not.toContain(ALL_STREETS[0]);
    }
    const { data } = await b.db.from("businesses").select("id, street_marks");
    expect(data).toEqual([
      { id: b.businessId, street_marks: [{ id: ALL_STREETS[1], date: TODAY }] },
    ]);
  });

  it("won't finish another owner's test", async () => {
    for (const db of [b.db, visitor, admin]) {
      const { error } = await db.rpc("complete_experiment", {
        p_experiment_id: a.experimentId,
        p_end_date: TODAY,
        p_result: fromResult(RESULT),
      });
      expect(error).not.toBeNull();
    }
    expect((await read(a.db, a.businessId)).experiments[0].status).toBe("running");
  });
});

describe("flyer scan codes", () => {
  const token = () => randomBytes(16).toString("base64url");
  const aToken = token();
  const bToken = token();

  beforeAll(async () => {
    await must(
      a.db.from("scan_links").insert({
        experiment_id: a.experimentId,
        business_id: a.businessId,
        token: aToken,
        contact: "Call 555-0100",
      }),
    );
    await must(
      b.db.from("scan_links").insert({
        experiment_id: b.experimentId,
        business_id: b.businessId,
        token: bToken,
      }),
    );
  });

  it("won't make a code for another owner's test", async () => {
    for (const business_id of [a.businessId, b.businessId]) {
      const { error } = await b.db.from("scan_links").insert({
        experiment_id: a.experimentId,
        business_id,
        token: token(),
      });
      expect(error).not.toBeNull();
    }
  });

  it("lets each owner see only their own codes and counts", async () => {
    const links = await must(b.db.from("scan_links").select("token"));
    expect(links).toEqual([{ token: bToken }]);
    const { data: days } = await b.db
      .from("scan_days")
      .select("*")
      .eq("experiment_id", a.experimentId);
    expect(days).toEqual([]);
    for (const table of ["scan_links", "scan_days"] as const) {
      const { error } = await visitor.from(table).select("*");
      expect(error?.code).toBe(DENIED);
    }
  });

  it("lets an owner change only the contact line", async () => {
    for (const change of [{ token: token() }, { business_id: b.businessId }]) {
      const { error } = await a.db
        .from("scan_links")
        .update(change)
        .eq("experiment_id", a.experimentId);
      expect(error?.code).toBe(DENIED);
    }
    const { error: tooLong } = await a.db
      .from("scan_links")
      .update({ contact: "x".repeat(121) })
      .eq("experiment_id", a.experimentId);
    expect(tooLong).not.toBeNull();
    const changed = await must(
      b.db
        .from("scan_links")
        .update({ contact: "Not yours" })
        .eq("experiment_id", a.experimentId)
        .select("token"),
    );
    expect(changed).toEqual([]);
    const { error: badToken } = await a.db
      .from("scan_links")
      .insert({ experiment_id: b.experimentId, business_id: a.businessId, token: "short" });
    expect(badToken).not.toBeNull();
  });

  it("won't let owners or visitors type in their own counts", async () => {
    for (const db of [a.db, visitor]) {
      const { error } = await db
        .from("scan_days")
        .insert({ experiment_id: a.experimentId, day: TODAY, scans: 500 });
      expect(error).not.toBeNull();
    }
  });

  it("counts and shows scans only through the server", async () => {
    for (const db of [a.db, b.db, visitor]) {
      const count = await db.rpc("count_scan", { p_token: aToken, p_day: TODAY });
      expect(count.error?.code).toBe(DENIED);
      const page = await db.rpc("scan_page", { p_token: aToken });
      expect(page.error?.code).toBe(DENIED);
    }
    expect(await must(admin.rpc("count_scan", { p_token: aToken, p_day: TODAY }))).toBe(true);
    expect(await must(admin.rpc("count_scan", { p_token: aToken, p_day: TODAY }))).toBe(true);
    expect(await must(admin.rpc("count_scan", { p_token: aToken, p_day: "2020-01-01" }))).toBe(
      false,
    );
    expect(await must(admin.rpc("count_scan", { p_token: token(), p_day: TODAY }))).toBe(false);
    const days = await must(a.db.from("scan_days").select("day, scans"));
    expect(days).toEqual([{ day: TODAY, scans: 2 }]);
    expect(await must(b.db.from("scan_days").select("scans"))).toEqual([]);
  });

  it("shows a scan page only the flyer's own details", async () => {
    const page = (await must(admin.rpc("scan_page", { p_token: aToken }))) as Record<
      string,
      unknown
    >;
    const { promo_code } = (await must(
      a.db.from("experiments").select("promo_code").eq("id", a.experimentId).single(),
    ))!;
    expect(Object.keys(page).sort()).toEqual(
      [
        "businessName",
        "contact",
        "cycle",
        "oneTimeCents",
        "promoCode",
        "recurringCents",
        "serviceType",
        "status",
      ].sort(),
    );
    expect(page).toMatchObject({ promoCode: promo_code, contact: "Call 555-0100", status: "running" });
    expect(await must(admin.rpc("scan_page", { p_token: token() }))).toBeNull();
  });
});

describe("rules the database keeps", () => {
  const run = () => a.db.from("experiments");

  it("returns the same data the screens saved", async () => {
    const state = await read(a.db, a.businessId);
    expect(state.business.economics.oneTime).toEqual({ revenueCents: 4000, directCostCents: 500 });
    expect(comparisonIsStale(state)).toBe(false);
    expect(state.comparison?.result.decision.kind).toBe("test");
    expect(state.experiments[0].result).toEqual(RESULT);
    expect(state.experiments[0].shifts).toHaveLength(1);
    expect(state.experiments[0].forecast.evaluation).toEqual(
      state.comparison?.result.ranked[0].evaluation,
    );
  });

  it("allows one planned or running test", async () => {
    const { experiments } = await read(a.db, a.businessId);
    const { error } = await run().insert({
      ...fromPlan(a.businessId, experiments[0]),
      id: randomUUID(),
    });
    expect(error?.code).toBe("23505");
  });

  it("keeps the ranking period to 30 days or 3 months", async () => {
    const set = (ranking_months: number) =>
      a.db.from("businesses").update({ ranking_months }).eq("id", a.businessId);
    expect((await set(2)).error).not.toBeNull();
    expect((await set(3)).error).toBeNull();
    expect((await read(a.db, a.businessId)).business.limits.rankingMonths).toBe(3);
    expect((await set(1)).error).toBeNull();
  });

  it("allows one business per owner", async () => {
    const { error } = await a.db.from("businesses").insert({ name: "Second" });
    expect(error?.code).toBe("23505");
  });

  it("stores every area of the Irvine map, each linked once", async () => {
    let state = await read(a.db, a.businessId);
    for (const zone of irvine.zones)
      state = workspaceReducer(state, {
        type: "saveNeighborhood",
        neighborhood: chooseZone(state, zone, randomUUID),
      });
    const rows = state.neighborhoods.map((area) => fromNeighborhood(a.businessId, area));
    await must(a.db.from("neighborhoods").upsert(rows));

    const stored = coverageOf(await read(a.db, a.businessId), irvine.zones);
    expect(stored.every(({ isChosen }) => isChosen)).toBe(true);

    const [zone] = irvine.zones;
    const again = (db: Db, businessId: string, mapZoneId = zone.id) =>
      db.from("neighborhoods").insert({
        business_id: businessId,
        name: "Same place",
        map_zone_id: mapZoneId,
      });
    expect((await again(a.db, a.businessId)).error?.code).toBe("23505");
    expect((await again(a.db, a.businessId, "Not A Zone")).error?.code).toBe("23514");
    // Another business can market in the same neighborhood.
    expect((await again(b.db, b.businessId)).error).toBeNull();
  });

  it("stores every street in Irvine, each once, and clears them", async () => {
    const save = (date: string) =>
      a.db
        .from("covered_streets")
        .upsert(ALL_STREETS.map((id) => fromStreet(a.businessId, { id, date })));
    await must(save(TODAY));
    await must(save("2026-01-02"));
    // More than the 1,000 rows the data API returns at once.
    const { streets } = await read(a.db, a.businessId);
    expect(streets).toHaveLength(ALL_STREETS.length);
    expect(new Set(streets.map(({ date }) => date))).toEqual(new Set(["2026-01-02"]));

    // The most the app clears in one go.
    await must(
      a.db
        .from("covered_streets")
        .delete()
        .eq("business_id", a.businessId)
        .in("street_id", ALL_STREETS.toSorted((x, y) => y.length - x.length).slice(0, MOST_AT_ONCE)),
    );
    expect((await read(a.db, a.businessId)).streets).toHaveLength(
      ALL_STREETS.length - MOST_AT_ONCE,
    );
  });

  it("limits how many streets there can be, and what they look like", async () => {
    const add = (ids: string[]) =>
      a.db
        .from("covered_streets")
        .insert(ids.map((id) => fromStreet(a.businessId, { id, date: TODAY })));
    expect((await add(Array.from({ length: 2000 }, (_, i) => `made-up/${i}`))).error).not.toBeNull();
    expect((await add(["12 Main Street, call Pat"])).error?.code).toBe("23514");
    expect((await read(a.db, a.businessId)).streets.length).toBeLessThan(5000);
  });

  it("never changes a saved forecast", async () => {
    const { error } = await run().update({ forecast: {} }).eq("id", a.experimentId);
    expect(error?.code).toBe(DENIED);
  });

  it("won't finish without final results", async () => {
    const { error } = await run()
      .update({ status: "completed", end_date: TODAY })
      .eq("id", a.experimentId);
    expect(error).not.toBeNull();
  });

  it("finishes once, then locks the results", async () => {
    const finish = () =>
      a.db.rpc("complete_experiment", {
        p_experiment_id: a.experimentId,
        p_end_date: TODAY,
        p_result: fromResult({ ...RESULT, notes: "Done", endedEarlyConfirmed: true }),
      });
    expect((await finish()).error).toBeNull();
    const [experiment] = (await read(a.db, a.businessId)).experiments;
    expect(experiment).toMatchObject({
      status: "completed",
      endDate: TODAY,
      result: { status: "final", notes: "Done", leads: null, endedEarlyConfirmed: true },
    });

    expect((await finish()).error).not.toBeNull();
    const edits = await Promise.all([
      a.db.from("experiment_results").update({ paying_customers: 99 }).eq("experiment_id", a.experimentId),
      a.db.from("experiment_shifts").update({ leads: 99 }).eq("experiment_id", a.experimentId),
      a.db.from("experiment_shifts").delete().eq("experiment_id", a.experimentId),
      run().update({ status: "running", end_date: null }).eq("id", a.experimentId),
    ]);
    for (const { error } of edits) expect(error).not.toBeNull();
  });
});

describe("deleting", () => {
  it("removes an owner's data and leaves the other's alone", async () => {
    await must(a.db.from("businesses").delete().eq("id", a.businessId));
    expect(await must(a.db.from("businesses").select("id"))).toEqual([]);
    expect(await must(a.db.from("covered_streets").select("street_id"))).toEqual([]);
    expect((await read(b.db, b.businessId)).experiments).toHaveLength(1);
  });

  it("removes a user who still has data", async () => {
    const { error } = await admin.auth.admin.deleteUser(b.userId);
    expect(error).toBeNull();
    // Their sign-in token still works for a while, but finds nothing.
    expect(await must(b.db.from("businesses").select("id"))).toEqual([]);
    const { error: insertError } = await b.db.from("businesses").insert({ name: "Back again" });
    expect(insertError).not.toBeNull();
  });
});
