import type { Database } from "@/lib/supabase/database.types";
import {
  workspaceSchema,
  type Business,
  type Comparison,
  type CoveredStreet,
  type Experiment,
  type ExperimentResult,
  type LabCandidate,
  type Neighborhood,
  type Shift,
  type Workspace,
} from "@/lib/workspace/types";

type Tables = Database["public"]["Tables"];
type Row<T extends keyof Tables> = Tables[T]["Row"];
type Insert<T extends keyof Tables> = Tables[T]["Insert"];
type ResultRow = Row<"experiment_results">;

/** A business with everything in it. `recommendations` holds only the newest. */
export interface WorkspaceRows extends Row<"businesses"> {
  neighborhoods: Row<"neighborhoods">[];
  recommendations: Row<"recommendations">[];
  experiments: (Row<"experiments"> & {
    experiment_shifts: Row<"experiment_shifts">[];
    // One per experiment. The API may return it alone or as a list.
    experiment_results: ResultRow | ResultRow[] | null;
  })[];
}

const byCreation = (a: { created_at: string }, b: { created_at: string }) =>
  a.created_at.localeCompare(b.created_at);

function toResult(row: ResultRow) {
  return {
    status: row.status,
    marketingSpendCents: row.marketing_spend_cents,
    extraCostsCents: row.extra_costs_cents,
    exposure: row.exposure,
    leads: row.leads,
    payingCustomers: row.paying_customers,
    revenueCents: row.revenue_cents,
    directCostsCents: row.direct_costs_cents,
    attribution: row.attribution,
    notes: row.notes,
    endedEarlyConfirmed: row.ended_early_confirmed,
  };
}

/** Builds what the screens use, checking that stored data has the right shape. */
export function toWorkspace(rows: WorkspaceRows): Workspace {
  const [latest] = rows.recommendations;
  return workspaceSchema.parse({
    version: 1,
    business: {
      id: rows.id,
      name: rows.name,
      serviceType: rows.service_type,
      zip: rows.zip,
      radiusMiles: rows.radius_miles,
      economics: {
        oneTime: rows.offers_one_time
          ? {
              revenueCents: rows.one_time_revenue_cents,
              directCostCents: rows.one_time_direct_cost_cents,
            }
          : null,
        recurring: rows.offers_recurring
          ? {
              revenuePerCycleCents: rows.recurring_revenue_cents,
              directCostPerCycleCents: rows.recurring_direct_cost_cents,
              cycle: rows.billing_cycle,
              expectedRetentionMonths: rows.expected_retention_months,
            }
          : null,
        recurringShare: rows.recurring_share,
      },
      limits: {
        budgetCents: rows.budget_cents,
        capacityNewCustomers: rows.capacity_new_customers,
        lossLimitCents: rows.loss_limit_cents,
        rankingMonths: rows.ranking_months === 3 ? 3 : 1,
      },
    },
    neighborhoods: rows.neighborhoods
      .toSorted(byCreation)
      .map(({ map_zone_id, ...area }) => ({ ...area, mapZoneId: map_zone_id })),
    candidates: rows.lab_candidates,
    comparison: latest
      ? {
          createdAt: latest.created_at,
          economics: latest.economics,
          limits: latest.limits,
          candidates: latest.candidates,
          result: latest.result,
        }
      : null,
    streets: rows.street_marks,
    experiments: rows.experiments.toSorted(byCreation).map((row) => {
      const result = [row.experiment_results].flat()[0];
      return {
        id: row.id,
        channel: row.channel,
        neighborhoodId: row.neighborhood_id,
        neighborhoodName: row.neighborhood_name,
        status: row.status,
        createdAt: row.created_at,
        startDate: row.start_date,
        endDate: row.end_date,
        promoCode: row.promo_code,
        forecast: row.forecast,
        shifts: row.experiment_shifts.map((shift) => ({
          id: shift.id,
          date: shift.date,
          exposure: shift.exposure,
          spendCents: shift.spend_cents,
          leads: shift.leads,
          payingCustomers: shift.paying_customers,
          notes: shift.notes,
        })),
        result: result ? toResult(result) : null,
      };
    }),
  });
}

export const fromStreet = (
  businessId: string,
  { id, date }: CoveredStreet,
): Insert<"covered_streets"> => ({
  business_id: businessId,
  street_id: id,
  covered_on: date,
});

export function fromBusiness({
  name,
  serviceType,
  zip,
  radiusMiles,
  economics: { oneTime, recurring, recurringShare },
  limits,
}: Business): Tables["businesses"]["Update"] {
  return {
    name,
    service_type: serviceType,
    zip,
    radius_miles: radiusMiles,
    offers_one_time: oneTime !== null,
    one_time_revenue_cents: oneTime?.revenueCents ?? null,
    one_time_direct_cost_cents: oneTime?.directCostCents ?? null,
    offers_recurring: recurring !== null,
    billing_cycle: recurring?.cycle ?? "monthly",
    recurring_revenue_cents: recurring?.revenuePerCycleCents ?? null,
    recurring_direct_cost_cents: recurring?.directCostPerCycleCents ?? null,
    expected_retention_months: recurring?.expectedRetentionMonths ?? null,
    recurring_share: recurringShare,
    budget_cents: limits.budgetCents,
    capacity_new_customers: limits.capacityNewCustomers,
    loss_limit_cents: limits.lossLimitCents,
    ranking_months: limits.rankingMonths ?? 1,
  };
}

export function fromNeighborhood(
  businessId: string,
  { id, name, notes, households, excluded, mapZoneId }: Neighborhood,
): Insert<"neighborhoods"> {
  return {
    id,
    business_id: businessId,
    name,
    notes,
    households,
    excluded,
    map_zone_id: mapZoneId,
  };
}

// Typed data is valid JSON, but TypeScript can't see that for interfaces.
type JsonColumn = Insert<"experiments">["forecast"];
const toJson = (value: object) => value as JsonColumn;

export const fromCandidates = (
  candidates: LabCandidate[],
): Tables["businesses"]["Update"] => ({ lab_candidates: toJson(candidates) });

export function fromComparison(
  businessId: string,
  { economics, limits, candidates, result }: Comparison,
): Insert<"recommendations"> {
  return {
    business_id: businessId,
    rule_version: result.ruleVersion,
    economics: toJson(economics),
    limits: toJson(limits),
    candidates: toJson(candidates),
    result: toJson(result),
  };
}

export function fromPlan(
  businessId: string,
  experiment: Experiment,
): Insert<"experiments"> {
  return {
    id: experiment.id,
    business_id: businessId,
    neighborhood_id: experiment.neighborhoodId,
    neighborhood_name: experiment.neighborhoodName,
    channel: experiment.channel,
    promo_code: experiment.promoCode,
    forecast: toJson(experiment.forecast),
  };
}

export function fromShift(
  businessId: string,
  experimentId: string,
  shift: Shift,
): Insert<"experiment_shifts"> {
  return {
    id: shift.id,
    experiment_id: experimentId,
    business_id: businessId,
    date: shift.date,
    exposure: shift.exposure,
    spend_cents: shift.spendCents,
    leads: shift.leads,
    paying_customers: shift.payingCustomers,
    notes: shift.notes,
  };
}

export function fromResult(result: ExperimentResult) {
  return {
    marketing_spend_cents: result.marketingSpendCents,
    extra_costs_cents: result.extraCostsCents,
    exposure: result.exposure,
    leads: result.leads,
    paying_customers: result.payingCustomers,
    revenue_cents: result.revenueCents,
    direct_costs_cents: result.directCostsCents,
    attribution: result.attribution,
    notes: result.notes,
    ended_early_confirmed: result.endedEarlyConfirmed,
  };
}
