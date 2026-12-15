import type { BillingCycle, BusinessEconomics } from "./types";

/** Average billing cycles in a month (a twelfth of a year). */
export const CYCLES_PER_MONTH: Record<BillingCycle, number> = {
  weekly: 52 / 12,
  biweekly: 26 / 12,
  monthly: 1,
  quarterly: 1 / 3,
};

export type EconomicsIssue =
  | "no_plan"
  | "one_time_revenue_missing"
  | "one_time_cost_missing"
  | "recurring_revenue_missing"
  | "recurring_cost_missing"
  | "recurring_share_missing"
  | "recurring_share_invalid"
  | "retention_invalid"
  | "amount_invalid";

/** Validated per-customer economics. Cents are unrounded until the final result. */
export interface CustomerValue {
  /** Contribution from one one-time job, or null if not offered. */
  oneTimeCents: number | null;
  /** Contribution per month from one recurring customer, or null if not offered. */
  recurringMonthlyCents: number | null;
  recurringShare: number;
  retentionMonths: number | null;
}

export function isCents(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

export function resolveEconomics(
  economics: BusinessEconomics,
):
  | { ok: true; value: CustomerValue }
  | { ok: false; issues: EconomicsIssue[] } {
  const { oneTime, recurring } = economics;
  const issues: EconomicsIssue[] = [];

  if (!oneTime && !recurring) return { ok: false, issues: ["no_plan"] };

  if (oneTime) {
    if (oneTime.revenueCents === null) issues.push("one_time_revenue_missing");
    if (oneTime.directCostCents === null) issues.push("one_time_cost_missing");
  }

  if (recurring) {
    if (recurring.revenuePerCycleCents === null)
      issues.push("recurring_revenue_missing");
    if (recurring.directCostPerCycleCents === null)
      issues.push("recurring_cost_missing");
    const months = recurring.expectedRetentionMonths;
    if (months !== null && !(Number.isFinite(months) && months >= 1))
      issues.push("retention_invalid");
  }

  const amounts = [
    oneTime?.revenueCents,
    oneTime?.directCostCents,
    recurring?.revenuePerCycleCents,
    recurring?.directCostPerCycleCents,
  ];
  if (amounts.some((cents) => cents != null && !isCents(cents)))
    issues.push("amount_invalid");

  let recurringShare = recurring ? 1 : 0;
  if (oneTime && recurring) {
    const share = economics.recurringShare;
    if (share === null) issues.push("recurring_share_missing");
    else if (!(share >= 0 && share <= 1)) issues.push("recurring_share_invalid");
    else recurringShare = share;
  }

  if (issues.length > 0) return { ok: false, issues };

  return {
    ok: true,
    value: {
      oneTimeCents: oneTime
        ? oneTime.revenueCents! - oneTime.directCostCents!
        : null,
      recurringMonthlyCents: recurring
        ? (recurring.revenuePerCycleCents! -
            recurring.directCostPerCycleCents!) *
          CYCLES_PER_MONTH[recurring.cycle]
        : null,
      recurringShare,
      retentionMonths: recurring?.expectedRetentionMonths ?? null,
    },
  };
}

/**
 * Average contribution from one new customer over `months`.
 *
 * One-time contribution is added once and never multiplied. Recurring
 * contribution stops at the expected retention. Returns null when the answer
 * depends on a retention estimate that the owner has not given.
 */
export function contributionOverMonths(
  value: CustomerValue,
  months: number,
): number | null {
  const { recurringShare: share, retentionMonths } = value;
  const oneTime = (1 - share) * (value.oneTimeCents ?? 0);
  if (share === 0) return oneTime;
  if (months > 1 && retentionMonths === null) return null;

  const activeMonths = Math.min(months, retentionMonths ?? months);
  return share * (value.recurringMonthlyCents ?? 0) * activeMonths + oneTime;
}

/** Contribution over a customer's whole expected stay. */
export function lifetimeContribution(value: CustomerValue): number | null {
  if (value.recurringShare > 0 && value.retentionMonths === null) return null;
  return contributionOverMonths(value, value.retentionMonths ?? 1);
}
