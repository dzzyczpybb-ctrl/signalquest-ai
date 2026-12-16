import {
  marketingCac,
  measuredNet,
  observedNet,
  type Channel,
} from "@/lib/engine";
import { MEASUREMENT_DAYS, daysRun, knownTotal } from "./selectors";
import type { Experiment } from "./types";

export interface TestProgress {
  /** Day of the measurement period, counting from 1. Can run past the end. */
  day: number;
  isOver: boolean;
  /** Homes or offers, or cents for digital ads. Null logged means unknown. */
  reach: { logged: number | null; planned: number | null };
  /** `isMinimum` when a shift left the number of customers blank. */
  customers: { logged: number | null; likely: number; isMinimum: boolean };
  /**
   * Customers still needed to cover the planned cost, at the planned value per
   * customer. Null when it can't be worked out.
   */
  toBreakEven: number | null;
}

/** How a running test is going, from what has been logged so far. */
export function testProgress(experiment: Experiment, today: string): TestProgress {
  const { channel, shifts, forecast, startDate } = experiment;
  const isAds = channel === "digital_ad";
  // Nothing logged yet is a real zero. A shift with a blank is not.
  const logged = (values: (number | null)[]) =>
    values.length === 0 ? 0 : knownTotal(values).total;
  const customers = logged(shifts.map(({ payingCustomers }) => payingCustomers));
  const { breakEvenCustomers, scenarios } = forecast.evaluation;
  const day = Math.max(daysRun(startDate, today) ?? 1, 1);
  return {
    day,
    isOver: day > MEASUREMENT_DAYS,
    reach: {
      logged: logged(
        shifts.map(({ exposure, spendCents }) => (isAds ? spendCents : exposure)),
      ),
      planned: isAds ? forecast.marketingSpendCents : forecast.plannedExposure,
    },
    customers: {
      logged: customers,
      likely: scenarios.base.customers,
      isMinimum: shifts.some(({ payingCustomers }) => payingCustomers === null),
    },
    toBreakEven:
      breakEvenCustomers === null || customers === null
        ? null
        : Math.max(breakEvenCustomers - customers, 0),
  };
}

const netOf = ({ result }: Experiment) => (result ? observedNet(result) : null);

/** Marketing spent per new customer, over the tests where both are known. */
function costPerCustomer(tests: Experiment[]) {
  let spend = 0;
  let customers = 0;
  let counted = 0;
  for (const { result } of tests) {
    if (!result || result.marketingSpendCents === null) continue;
    if (result.payingCustomers === null) continue;
    spend += result.marketingSpendCents;
    customers += result.payingCustomers;
    counted += 1;
  }
  return { cents: marketingCac(spend, customers), customers, tests: counted };
}

export interface RunningPoint {
  experiment: Experiment;
  /** Totals after this test. */
  actualCents: number;
  likelyCents: number;
}

/**
 * Adds up finished tests, oldest first. Tests whose real result is unknown are
 * left out of both lines, so the two can be compared fairly.
 */
export function runningTotal(completed: Experiment[]): RunningPoint[] {
  let actualCents = 0;
  let likelyCents = 0;
  return completed
    .filter((test) => netOf(test) !== null)
    .sort((a, b) =>
      (a.endDate ?? a.createdAt).localeCompare(b.endDate ?? b.createdAt),
    )
    .map((experiment) => {
      actualCents += netOf(experiment)!;
      likelyCents += measuredNet(experiment.forecast.evaluation).base;
      return { experiment, actualCents, likelyCents };
    });
}

/** Everything the finished tests add up to. Unknown results are counted apart. */
export function totalsOf(completed: Experiment[]) {
  const nets = completed.map(netOf);
  const known = nets.filter((net) => net !== null);
  return {
    net: knownTotal(nets),
    customers: knownTotal(
      completed.map(({ result }) => result?.payingCustomers ?? null),
    ),
    costPerCustomer: costPerCustomer(completed),
    madeMoney: { count: known.filter((net) => net > 0).length, of: known.length },
    worstNetCents: known.length > 0 ? Math.min(...known) : null,
  };
}

/** What one new customer has cost on each channel, cheapest first. */
export function costByChannel(completed: Experiment[]) {
  return [...new Set(completed.map(({ channel }) => channel))]
    .map((channel: Channel) => ({
      channel,
      ...costPerCustomer(completed.filter((test) => test.channel === channel)),
    }))
    .filter(({ tests }) => tests > 0)
    .sort((a, b) => (a.cents ?? Infinity) - (b.cents ?? Infinity));
}
