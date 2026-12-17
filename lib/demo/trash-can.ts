import { mapZones } from "@/lib/map/zones";
import type { Workspace } from "@/lib/workspace/types";

/**
 * Prices, costs and limits are the founder's, from their former trash-can business
 * in Greenwood, Tustin (given on 2026-12-16): jobs ran $50 to $100, about $70 on
 * average, with about $2 of direct cost each. The three possible tests and their
 * customer guesses are assumptions, first taken from the illustrative dashboard in
 * docs/reference. There are no real results: do not add any without the founder's
 * own numbers.
 */
export const trashCanSeed: Workspace = {
  version: 1,
  business: {
    id: "demo-trash-can",
    name: "Trash-can cleaning demo",
    serviceType: "Trash-can cleaning",
    zip: "",
    radiusMiles: null,
    economics: {
      oneTime: { revenueCents: 7000, directCostCents: 200 },
      recurring: null,
      recurringShare: null,
    },
    limits: {
      budgetCents: 10000,
      capacityNewCustomers: 20,
      lossLimitCents: 10000,
    },
  },
  // Greenwood is where the founder worked. The two Irvine areas are only other
  // places one could try. The demo starts with no tests, so it claims nothing
  // about marketing in any of them.
  neighborhoods: [
    ["zone-a", "Greenwood (Tustin)"],
    ["zone-b", "Northwood"],
    ["zone-c", "University Park"],
  ].map(([id, name]) => {
    const zone = mapZones.find((zone) => zone.name === name)!;
    return {
      id,
      name,
      notes: "",
      households: zone.homes,
      excluded: false,
      mapZoneId: zone.id,
    };
  }),
  candidates: [
    {
      id: "trash-a",
      channel: "referral",
      neighborhoodId: "zone-a",
      marketingSpendCents: 4000,
      extraCostsCents: 1000,
      customers: { low: 1, base: 3, high: 5 },
      plannedExposure: 20,
      ownEstimate: null,
    },
    {
      id: "trash-b",
      channel: "flyer",
      neighborhoodId: "zone-b",
      marketingSpendCents: 6000,
      extraCostsCents: 1000,
      customers: { low: 0, base: 2, high: 5 },
      plannedExposure: 200,
      ownEstimate: null,
    },
    {
      id: "trash-c",
      channel: "digital_ad",
      neighborhoodId: "zone-c",
      marketingSpendCents: 10000,
      extraCostsCents: 0,
      customers: { low: 0, base: 2, high: 4 },
      plannedExposure: null,
      ownEstimate: null,
    },
  ],
  comparison: null,
  experiments: [],
  streets: [],
};
