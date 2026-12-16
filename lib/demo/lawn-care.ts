import { rankCandidates } from "@/lib/engine";
import type {
  Business,
  Experiment,
  LabCandidate,
  Neighborhood,
  Workspace,
} from "@/lib/workspace/types";

// Every number in this file is simulated. No real business is described.

const business: Business = {
  id: "demo-lawn-care",
  name: "Greenline Lawn Care",
  serviceType: "Lawn care",
  zip: "",
  radiusMiles: 8,
  economics: {
    oneTime: { revenueCents: 12000, directCostCents: 7000 },
    recurring: {
      revenuePerCycleCents: 4500,
      directCostPerCycleCents: 2700,
      cycle: "biweekly",
      expectedRetentionMonths: 7,
    },
    recurringShare: 0.6,
  },
  limits: {
    budgetCents: 25000,
    capacityNewCustomers: 8,
    lossLimitCents: 30000,
  },
};

const neighborhoods: Neighborhood[] = [
  {
    id: "maple-ridge",
    name: "Maple Ridge",
    notes: "Larger yards. Most homes are set back from the road.",
    households: 420,
    excluded: false,
    mapZoneId: null,
  },
  {
    id: "cedar-park",
    name: "Cedar Park",
    notes: "Newer homes with small yards.",
    households: 310,
    excluded: false,
    mapZoneId: null,
  },
  {
    id: "birch-hollow",
    name: "Birch Hollow",
    notes: "Close to two current customers.",
    households: 260,
    excluded: false,
    mapZoneId: null,
  },
  {
    id: "willow-bend",
    name: "Willow Bend",
    notes: "The homeowners' association already pays for mowing.",
    households: 190,
    excluded: true,
    mapZoneId: null,
  },
];

const areaName = (id: string) =>
  neighborhoods.find((area) => area.id === id)!.name;

/** Builds a finished test whose forecast comes from the real engine. */
function finished(
  plan: LabCandidate,
  details: Pick<Experiment, "startDate" | "endDate" | "promoCode" | "result">,
): Experiment {
  const { ruleVersion, ranked } = rankCandidates({
    economics: business.economics,
    limits: business.limits,
    candidates: [plan],
  });
  return {
    id: plan.id,
    channel: plan.channel,
    neighborhoodId: plan.neighborhoodId,
    neighborhoodName: areaName(plan.neighborhoodId),
    status: "completed",
    createdAt: `${details.startDate}T09:00:00.000Z`,
    forecast: {
      ruleVersion,
      economics: business.economics,
      marketingSpendCents: plan.marketingSpendCents!,
      extraCostsCents: plan.extraCostsCents!,
      plannedExposure: plan.plannedExposure,
      evaluation: ranked[0].evaluation,
    },
    shifts: [],
    ...details,
  };
}

const experiments: Experiment[] = [
  finished(
    {
      id: "sim-flyers-maple",
      channel: "flyer",
      neighborhoodId: "maple-ridge",
      marketingSpendCents: 9000,
      extraCostsCents: 2000,
      customers: { low: 2, base: 4, high: 7 },
      plannedExposure: 300,
      ownEstimate: null,
    },
    {
      startDate: "2026-08-03",
      endDate: "2026-09-01",
      promoCode: "MAPLE-F1",
      result: {
        status: "final",
        marketingSpendCents: 9000,
        extraCostsCents: 2000,
        exposure: 300,
        leads: 9,
        payingCustomers: 4,
        revenueCents: 42000,
        directCostsCents: 24800,
        attribution: "promo_code",
        notes: "Two asked for hedge trimming as well.",
        endedEarlyConfirmed: null,
      },
    },
  ),
  finished(
    {
      id: "sim-ads-cedar",
      channel: "digital_ad",
      neighborhoodId: "cedar-park",
      marketingSpendCents: 18000,
      extraCostsCents: 0,
      customers: { low: 2, base: 5, high: 8 },
      plannedExposure: null,
      ownEstimate: null,
    },
    {
      startDate: "2026-09-07",
      endDate: "2026-10-06",
      promoCode: "CEDAR-D1",
      result: {
        status: "final",
        marketingSpendCents: 18000,
        extraCostsCents: 0,
        exposure: null,
        leads: 11,
        payingCustomers: 3,
        revenueCents: 30000,
        directCostsCents: 17800,
        attribution: "asked_customer",
        notes: "Many enquiries came from outside the service area.",
        endedEarlyConfirmed: null,
      },
    },
  ),
  finished(
    {
      id: "sim-referral-maple",
      channel: "referral",
      neighborhoodId: "maple-ridge",
      marketingSpendCents: 6000,
      extraCostsCents: 1000,
      customers: { low: 1, base: 3, high: 5 },
      plannedExposure: 25,
      ownEstimate: null,
    },
    {
      startDate: "2026-10-10",
      endDate: "2026-11-08",
      promoCode: "MAPLE-R1",
      result: {
        status: "final",
        marketingSpendCents: 6000,
        extraCostsCents: 1000,
        exposure: 25,
        leads: 5,
        payingCustomers: 3,
        revenueCents: 30000,
        directCostsCents: 17800,
        attribution: "promo_code",
        notes: "",
        endedEarlyConfirmed: null,
      },
    },
  ),
  finished(
    {
      id: "sim-flyers-birch",
      channel: "flyer",
      neighborhoodId: "birch-hollow",
      marketingSpendCents: 8000,
      extraCostsCents: 2000,
      customers: { low: 1, base: 3, high: 6 },
      plannedExposure: 250,
      ownEstimate: null,
    },
    {
      startDate: "2026-11-10",
      endDate: "2026-12-09",
      promoCode: "BIRCH-F1",
      result: {
        status: "final",
        marketingSpendCents: 8000,
        extraCostsCents: 2000,
        exposure: 250,
        leads: null,
        payingCustomers: 5,
        revenueCents: 51000,
        directCostsCents: 30200,
        // A guess, so the engine leaves this result out of its learning.
        attribution: "estimate",
        notes: "Forgot to ask new customers how they found us.",
        endedEarlyConfirmed: null,
      },
    },
  ),
];

const candidates: LabCandidate[] = [
  {
    id: "lawn-a",
    channel: "flyer",
    neighborhoodId: "maple-ridge",
    marketingSpendCents: 9000,
    extraCostsCents: 2000,
    customers: { low: 2, base: 4, high: 7 },
    plannedExposure: 300,
    ownEstimate: null,
  },
  {
    id: "lawn-b",
    channel: "referral",
    neighborhoodId: "birch-hollow",
    marketingSpendCents: 7500,
    extraCostsCents: 1000,
    customers: { low: 1, base: 3, high: 6 },
    plannedExposure: 30,
    ownEstimate: null,
  },
  {
    id: "lawn-c",
    channel: "digital_ad",
    neighborhoodId: "cedar-park",
    marketingSpendCents: 18000,
    extraCostsCents: 0,
    customers: { low: 1, base: 4, high: 7 },
    plannedExposure: null,
    ownEstimate: null,
  },
];

export const lawnCareSeed: Workspace = {
  version: 1,
  business,
  neighborhoods,
  candidates,
  comparison: null,
  experiments,
  streets: [],
};
