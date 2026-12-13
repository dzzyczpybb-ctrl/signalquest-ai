import type {
  AttributionMethod,
  BillingCycle,
  CandidateWarning,
  Channel,
  EconomicsIssue,
  ExclusionReason,
  ResultExclusion,
} from "./engine";
import { formatCents, formatNumber } from "./format";
import type { BusinessLimits } from "./engine";
import type { CoverageStatus } from "./map/coverage";
import type { Experiment } from "./workspace/types";

// Plain-language wording for engine codes. Keep jargon out of the screens.

export const CHANNEL_LABEL: Record<Channel, string> = {
  referral: "Referrals",
  flyer: "Flyers",
  digital_ad: "Digital ads",
};

/** What gets counted to measure effort on each channel. */
export const EXPOSURE_LABEL: Record<Channel, string> = {
  referral: "Referral offers made",
  flyer: "Households reached",
  digital_ad: "Ad spend",
};

export const CYCLE_LABEL: Record<BillingCycle, string> = {
  weekly: "Every week",
  biweekly: "Every 2 weeks",
  monthly: "Every month",
  quarterly: "Every 3 months",
};

export const STATUS_LABEL: Record<Experiment["status"], string> = {
  planned: "Planned",
  running: "Running",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const ATTRIBUTION_LABEL: Record<AttributionMethod, string> = {
  promo_code: "They used the promo code",
  qr: "They scanned the QR code",
  asked_customer: "I asked each customer",
  estimate: "I'm estimating",
  other: "Another way",
};

export function exclusionText(
  reason: ExclusionReason,
  limits: BusinessLimits,
): string {
  switch (reason) {
    case "over_budget":
      return `The marketing spend is over your ${formatCents(limits.budgetCents)} budget.`;
    case "over_capacity":
      return `The likely number of customers is more than the ${formatNumber(limits.capacityNewCustomers)} you can take on.`;
    case "over_loss_limit":
      return `You could lose more than your ${formatCents(limits.lossLimitCents)} limit.`;
    case "spend_missing":
      return "The marketing spend is missing.";
    case "extra_costs_missing":
      return "The extra costs are missing.";
    case "customers_missing":
      return "A customer estimate is missing.";
    case "cost_invalid":
      return "A cost isn't a valid amount.";
    case "customers_invalid":
      return "The customer estimates are out of order.";
  }
}

export const WARNING_TEXT: Record<CandidateWarning, string> = {
  high_case_over_capacity:
    "If this goes very well, you may get more customers than you can take on.",
  capacity_unknown:
    "We don't know how many new customers you can take on, so we couldn't check that.",
};

export const LEARNING_EXCLUSION_TEXT: Record<ResultExclusion, string> = {
  other_business: "It belongs to another business.",
  other_channel: "It used a different type of marketing.",
  duplicate: "It was counted already.",
  not_completed: "The test wasn't completed.",
  not_final: "The results are still a draft.",
  customers_unknown: "The number of new customers is unknown.",
  exposure_unknown: "We don't know how many people it reached.",
  invalid_data: "Some of the numbers aren't valid.",
  unreliable_attribution: "We can't be sure these customers came from the test.",
  duration_unknown: "We don't know how long it ran.",
};

export const ECONOMICS_TEXT: Record<EconomicsIssue, string> = {
  no_plan: "Choose at least one type of customer.",
  one_time_revenue_missing: "Enter what you charge for one job.",
  one_time_cost_missing: "Enter what one job costs you, or 0.",
  recurring_revenue_missing: "Enter what you charge each time you bill.",
  recurring_cost_missing: "Enter what it costs you per bill, or 0.",
  recurring_share_missing: "Enter the share of new customers who sign up.",
  recurring_share_invalid: "Enter a share from 0 to 100.",
  retention_invalid: "Enter at least 1 month.",
  amount_invalid: "Enter a valid dollar amount.",
};

/** Where an area stands, in words, so the map never relies on color alone. */
export const COVERAGE_LABEL: Record<CoverageStatus, string> = {
  none: "Not chosen",
  chosen: "Chosen, not marketed yet",
  testing: "Test under way",
  marketed: "Marketed",
};

/** Shorter wording that fits under a name on the map. */
export const STATUS_ON_MAP: Record<CoverageStatus, string> = {
  ...COVERAGE_LABEL,
  chosen: "Chosen",
};
