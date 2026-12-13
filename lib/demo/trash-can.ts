import { irvine } from "@/lib/map/irvine";
import type { Workspace } from "@/lib/workspace/types";

/**
 * Placeholder figures. The $35 contribution, $120 budget and first test come
 * from the illustrative dashboard in docs/reference; everything else is an
 * assumption. Replace them with the founder's real figures once provided, then
 * change the label in workspaces.ts. Do not present these as real results.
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
      oneTime: { revenueCents: 5000, directCostCents: 1500 },
      recurring: null,
      recurringShare: null,
    },
    limits: {
      budgetCents: 12000,
      capacityNewCustomers: 10,
      lossLimitCents: null,
    },
  },
  // Real neighborhoods with real home counts, so the map has something to show.
  // Nothing is claimed about marketing there: the demo starts with no tests.
  // Real neighborhoods and home counts, so the map has something to show. The demo
  // starts with no tests, so it claims nothing about marketing there.
  neighborhoods: [
    ["zone-a", "Woodbridge"],
    ["zone-b", "Northwood"],
    ["zone-c", "University Park"],
  ].map(([id, name]) => {
    const zone = irvine.zones.find((zone) => zone.name === name)!;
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
};
