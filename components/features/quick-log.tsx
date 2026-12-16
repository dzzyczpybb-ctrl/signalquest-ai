"use client";

import { CircleCheck, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Alert, Card, SectionTitle } from "@/components/ui/display";
import { Counter } from "@/components/ui/counter";
import { CheckboxField, NumberField, TextField } from "@/components/ui/fields";
import { useWorkspace } from "@/components/workspace/workspace-context";
import {
  observedNet,
  takingsAtUsualPrices,
  type AttributionMethod,
} from "@/lib/engine";
import {
  formatCents,
  formatDate,
  formatNumber,
  plural,
  todayIso,
} from "@/lib/format";
import { newId } from "@/lib/id";
import { daysRun, shiftTotals } from "@/lib/workspace/selectors";
import type { Experiment, ExperimentResult } from "@/lib/workspace/types";
import { EndedEarlyQuestion, endedEarly } from "./ended-early";
import { ShiftStreets } from "./shift-streets";

const REACH_WORD: Record<"flyer" | "referral", { one: string; many: string }> =
  {
    flyer: { one: "home", many: "homes" },
    referral: { one: "offer", many: "offers" },
  };

function dateError(date: string, startDate: string): string | undefined {
  if (!date) return "Choose a date.";
  if (date > todayIso()) return "Choose today or an earlier date.";
  if (date < startDate)
    return `Choose a date on or after ${formatDate(startDate)}, when the test started.`;
}

/** What has been logged so far, in one line. */
function soFar(experiment: Experiment): string | null {
  const { shifts, channel } = experiment;
  if (shifts.length === 0) return null;
  const totals = shiftTotals(shifts);
  const parts = [
    totals.payingCustomers !== null &&
      plural(totals.payingCustomers, "new customer"),
    channel !== "digital_ad" &&
      totals.exposure !== null &&
      plural(
        totals.exposure,
        REACH_WORD[channel].one,
        REACH_WORD[channel].many,
      ),
    plural(new Set(shifts.map(({ date }) => date)).size, "day"),
  ];
  return parts.filter(Boolean).join(" · ");
}

/**
 * Logging a day with big buttons: new customers and people reached. Everything
 * else is optional and folded away.
 */
export function QuickShift({ experiment }: { experiment: Experiment }) {
  const { state, dispatch } = useWorkspace();
  const { channel, shifts } = experiment;
  const today = todayIso();
  const [customers, setCustomers] = useState(0);
  const [reach, setReach] = useState(0);
  const [date, setDate] = useState(today);
  const [leads, setLeads] = useState<number | null>(null);
  const [spend, setSpend] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [streets, setStreets] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState<string | null>(null);
  const areaId = state.neighborhoods.find(
    ({ id }) => id === experiment.neighborhoodId,
  )?.mapZoneId;
  const word = channel === "digital_ad" ? null : REACH_WORD[channel];
  const totals = soFar(experiment);

  function save() {
    const problem =
      dateError(date, experiment.startDate!) ??
      (customers === 0 &&
      reach === 0 &&
      leads === null &&
      spend === null &&
      streets.length === 0
        ? "Add at least one number first."
        : undefined);
    setError(problem);
    setSaved(null);
    if (problem) return;
    dispatch({
      type: "saveShift",
      id: experiment.id,
      shift: {
        id: newId(),
        date,
        // Streets ticked without a count leave the number of homes unknown.
        exposure: word && (reach > 0 || streets.length === 0) ? reach : null,
        spendCents: spend,
        leads,
        payingCustomers: customers,
        notes: notes.trim(),
      },
    });
    if (streets.length > 0)
      dispatch({ type: "markStreets", ids: streets, date });
    setSaved(
      [
        plural(customers, "new customer"),
        word && plural(reach, word.one, word.many),
      ]
        .filter(Boolean)
        .join(" and ") +
        ` saved for ${date === today ? "today" : formatDate(date)}.`,
    );
    setCustomers(0);
    setReach(0);
    setLeads(null);
    setSpend(null);
    setNotes("");
    setStreets([]);
    setDate(today);
  }

  return (
    <Card labelledBy="quick-title">
      <SectionTitle id="quick-title">
        {date === today ? "Log today" : `Log ${formatDate(date)}`}
      </SectionTitle>
      <p className="mt-1 text-muted">
        {totals ? `So far: ${totals}.` : "Nothing logged yet."} Tap + as things
        happen, then save.
      </p>

      <div className="mt-5 grid gap-6 sm:grid-cols-2">
        <Counter
          label="New customers"
          hint="Who signed up and came from this test."
          value={customers}
          onChange={setCustomers}
        />
        {word && (
          <Counter
            label={channel === "flyer" ? "Homes reached" : "Offers made"}
            hint={
              channel === "flyer"
                ? "Flyers or hangers you left."
                : "Cards or offers you handed out."
            }
            value={reach}
            onChange={setReach}
            jumps={channel === "flyer" ? [10, 50] : [5]}
          />
        )}
      </div>

      {channel === "flyer" && areaId && (
        <div className="mt-5">
          <ShiftStreets
            areaId={areaId}
            date={date}
            picked={streets}
            onChange={setStreets}
          />
        </div>
      )}

      <details className="mt-5 rounded-button border border-line px-4">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium">
          More details (optional)
        </summary>
        <div className="grid gap-4 pt-2 pb-4 sm:grid-cols-2">
          <TextField
            label="Date"
            type="date"
            value={date}
            min={experiment.startDate ?? undefined}
            max={today}
            onChange={(event) => setDate(event.target.value)}
          />
          <NumberField
            label="People who got in touch"
            hint="Leave blank if you didn't count."
            value={leads}
            onChange={setLeads}
          />
          <NumberField
            label="Spent"
            kind="money"
            hint="Leave blank if it's the planned amount."
            value={spend}
            onChange={setSpend}
          />
          <TextField
            label="Notes"
            hint="Don't include names or addresses."
            value={notes}
            maxLength={300}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
      </details>

      {error && (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      )}
      <div role="status">
        {saved && (
          <Alert
            key={saved}
            tone="success"
            className="mt-4 motion-safe:animate-rise"
          >
            {saved}
          </Alert>
        )}
      </div>
      <Button className="mt-5" onClick={save}>
        <CircleCheck aria-hidden className="size-4" />
        {date === today ? "Save today" : `Save ${formatDate(date)}`}
      </Button>

      {shifts.length > 0 && (
        <details className="mt-6 border-t border-line pt-4">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium">
            {plural(shifts.length, "day")} logged
          </summary>
          <ul className="mt-1 divide-y divide-line">
            {[...shifts]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <div>
                    <p className="font-medium">{formatDate(item.date)}</p>
                    <p className="text-sm text-muted">
                      {[
                        item.payingCustomers !== null &&
                          plural(item.payingCustomers, "new customer"),
                        word &&
                          item.exposure !== null &&
                          plural(item.exposure, word.one, word.many),
                        item.leads !== null &&
                          `${formatNumber(item.leads)} got in touch`,
                        item.spendCents !== null &&
                          `${formatCents(item.spendCents)} spent`,
                        item.notes,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <ConfirmButton
                    variant="quiet"
                    aria-label={`Delete what you logged on ${formatDate(item.date)}`}
                    title="Delete this day?"
                    message={`This removes what you logged on ${formatDate(item.date)}.`}
                    confirmLabel="Delete"
                    confirmVariant="danger"
                    onConfirm={() =>
                      dispatch({
                        type: "removeShift",
                        id: experiment.id,
                        shiftId: item.id,
                      })
                    }
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </ConfirmButton>
                </li>
              ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

const HOW_KNOWN: { value: AttributionMethod | "unknown"; label: string }[] = [
  { value: "promo_code", label: "They gave the promo code" },
  { value: "asked_customer", label: "I asked each one how they heard" },
  { value: "estimate", label: "I'm guessing" },
  { value: "unknown", label: "I don't know" },
];

/**
 * Finishing a test in three questions: how many customers, how you know, and
 * whether it went as planned. Money is worked out from the plan and the usual
 * prices unless the owner says otherwise.
 */
export function QuickFinish({ experiment }: { experiment: Experiment }) {
  const { dispatch, basePath } = useWorkspace();
  const router = useRouter();
  const { channel, forecast, shifts } = experiment;
  const startDate = experiment.startDate!;
  const totals = shiftTotals(shifts);
  const { economics } = forecast;
  const hasBothPlans = economics.oneTime !== null && economics.recurring !== null;
  const word = channel === "digital_ad" ? null : REACH_WORD[channel];

  // Follows the daily logs until the owner changes the number.
  const logged = experiment.result?.payingCustomers ?? totals.payingCustomers ?? 0;
  const [typedCustomers, setCustomers] = useState<number | null>(null);
  const customers = typedCustomers ?? logged;
  const [typedRecurring, setRecurring] = useState<number | null>(null);
  const recurring =
    typedRecurring ?? Math.round(customers * (economics.recurringShare ?? 0));
  const [howKnown, setHowKnown] = useState<AttributionMethod | "unknown" | "">(
    "",
  );
  const [spentAsPlanned, setSpentAsPlanned] = useState(true);
  const [spend, setSpend] = useState<number | null>(
    forecast.marketingSpendCents,
  );
  const [extra, setExtra] = useState<number | null>(forecast.extraCostsCents);
  const reachLogged = totals.exposure !== null && totals.exposure > 0;
  const [reachAsSaid, setReachAsSaid] = useState(true);
  const [reach, setReach] = useState<number | null>(
    reachLogged ? totals.exposure : forecast.plannedExposure,
  );
  const [usualPrice, setUsualPrice] = useState(true);
  const [revenue, setRevenue] = useState<number | null>(null);
  const [directCosts, setDirectCosts] = useState<number | null>(null);
  const [endDate, setEndDate] = useState(todayIso);
  const [isChangingEnd, setIsChangingEnd] = useState(false);
  const [isOver, setIsOver] = useState<boolean | null>(null);
  const [notes, setNotes] = useState("");
  const [showErrors, setShowErrors] = useState(false);

  const split = Math.min(recurring, customers);
  const fromPrices = takingsAtUsualPrices(
    economics,
    customers,
    1,
    hasBothPlans ? split : undefined,
  );
  const result: ExperimentResult = {
    status: "draft",
    payingCustomers: customers,
    leads: totals.leads,
    exposure: word
      ? reachAsSaid
        ? reachLogged
          ? totals.exposure
          : forecast.plannedExposure
        : reach
      : null,
    marketingSpendCents: spentAsPlanned ? forecast.marketingSpendCents : spend,
    extraCostsCents: spentAsPlanned ? forecast.extraCostsCents : extra,
    revenueCents: usualPrice ? (fromPrices?.revenueCents ?? null) : revenue,
    directCostsCents: usualPrice
      ? (fromPrices?.directCostsCents ?? null)
      : directCosts,
    attribution: howKnown === "unknown" || howKnown === "" ? null : howKnown,
    notes: notes.trim(),
    endedEarlyConfirmed: null,
  };
  const net = observedNet(result);
  const days = daysRun(startDate, endDate);
  const isEarly = endedEarly(days);
  if (isEarly) result.endedEarlyConfirmed = isOver;
  const endError = dateError(endDate, startDate);
  const needsOver = isEarly && isOver === null;
  const hasErrors = howKnown === "" || Boolean(endError) || needsOver;

  return (
    <Card labelledBy="finish-title">
      <SectionTitle id="finish-title">Finish the test</SectionTitle>
      <p className="mt-1 text-muted">
        Three questions. We&apos;ve filled in what we could from your plan and
        your daily logs.
      </p>

      <ol className="mt-5 space-y-8">
        <li>
          <Counter
            label="1. How many new customers came from this test in all?"
            hint={
              totals.payingCustomers !== null && shifts.length > 0
                ? `Your daily logs add up to ${totals.payingCustomers}.`
                : "Only count customers who came from this test."
            }
            value={customers}
            onChange={setCustomers}
          />
          {hasBothPlans && customers > 0 && (
            <div className="mt-4">
              <Counter
                label="Of them, how many chose the regular plan?"
                value={split}
                onChange={(value) => setRecurring(Math.min(value, customers))}
              />
            </div>
          )}
        </li>

        <li>
          <fieldset>
            <legend className="font-medium">
              2. How do you know they came from this test?
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {HOW_KNOWN.map(({ value, label }) => (
                <label
                  key={value}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-button border px-4 ${
                    howKnown === value
                      ? "border-signal ring-1 ring-signal"
                      : "border-muted/70"
                  }`}
                >
                  <input
                    type="radio"
                    name="how-known"
                    value={value}
                    checked={howKnown === value}
                    onChange={() => setHowKnown(value)}
                    className="size-5 accent-signal"
                  />
                  {label}
                </label>
              ))}
            </div>
            {showErrors && howKnown === "" && (
              <p className="mt-2 text-sm text-danger-text">Choose an answer.</p>
            )}
            {(howKnown === "estimate" || howKnown === "unknown") && (
              <p className="mt-2 text-sm text-muted">
                That&apos;s fine. We&apos;ll save the result, but won&apos;t use
                it to improve future guesses.
              </p>
            )}
          </fieldset>
        </li>

        <li>
          <fieldset>
            <legend className="font-medium">3. Did it go as planned?</legend>
            <p className="text-sm text-muted">Untick anything that changed.</p>
            <div className="mt-2 space-y-3">
              <div>
                <CheckboxField
                  label={`I spent what I planned: ${formatCents(forecast.marketingSpendCents)}${forecast.extraCostsCents ? ` and ${formatCents(forecast.extraCostsCents)} extra` : ""}`}
                  checked={spentAsPlanned}
                  onChange={setSpentAsPlanned}
                />
                {!spentAsPlanned && (
                  <div className="mt-2 grid gap-4 pl-7 sm:grid-cols-2">
                    <NumberField
                      label="Marketing spend"
                      kind="money"
                      value={spend}
                      onChange={setSpend}
                    />
                    <NumberField
                      label="One-off extra costs"
                      kind="money"
                      value={extra}
                      onChange={setExtra}
                    />
                  </div>
                )}
              </div>

              {word && (
                <div>
                  <CheckboxField
                    label={
                      reachLogged
                        ? `I reached ${plural(totals.exposure!, word.one, word.many)}, as logged`
                        : `I reached the planned ${plural(forecast.plannedExposure ?? 0, word.one, word.many)}`
                    }
                    checked={reachAsSaid}
                    onChange={setReachAsSaid}
                  />
                  {!reachAsSaid && (
                    <div className="mt-2 max-w-xs pl-7">
                      <NumberField
                        label={`How many ${word.many}?`}
                        value={reach}
                        onChange={setReach}
                      />
                    </div>
                  )}
                </div>
              )}

              <div>
                <CheckboxField
                  label="Each new customer paid my usual price"
                  checked={usualPrice}
                  onChange={(checked) => {
                    setUsualPrice(checked);
                    if (!checked && fromPrices) {
                      setRevenue(fromPrices.revenueCents);
                      setDirectCosts(fromPrices.directCostsCents);
                    }
                  }}
                />
                {usualPrice ? (
                  <p className="pl-7 text-sm text-muted">
                    {fromPrices
                      ? `Worked out from your prices: ${formatCents(fromPrices.revenueCents)} coming in, ${formatCents(fromPrices.directCostsCents)} to do the work.`
                      : "Your prices aren't complete in Settings, so we can't work this out. Untick to enter the amounts."}
                  </p>
                ) : (
                  <div className="mt-2 grid gap-4 pl-7 sm:grid-cols-2">
                    <NumberField
                      label="Money they paid you"
                      kind="money"
                      value={revenue}
                      onChange={setRevenue}
                    />
                    <NumberField
                      label="Cost to do the work"
                      kind="money"
                      hint="Supplies, fuel and paid help."
                      value={directCosts}
                      onChange={setDirectCosts}
                    />
                  </div>
                )}
              </div>
            </div>
          </fieldset>
        </li>
      </ol>

      <div className="mt-8 border-t border-line pt-5">
        {isChangingEnd ? (
          <div className="max-w-xs">
            <TextField
              label="End date"
              type="date"
              value={endDate}
              min={startDate}
              max={todayIso()}
              error={endError}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </div>
        ) : (
          <p>
            Ends {endDate === todayIso() ? "today" : formatDate(endDate)}
            {days !== null && `, after ${plural(days, "day")}`}.{" "}
            <button
              type="button"
              className="min-h-11 text-signal underline underline-offset-4"
              onClick={() => setIsChangingEnd(true)}
            >
              Change the end date
            </button>
          </p>
        )}
        {isEarly && (
          <EndedEarlyQuestion
            days={days}
            value={isOver}
            onChange={setIsOver}
            showError={showErrors}
          />
        )}
        <details className="mt-3">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium text-signal">
            Add a note (optional)
          </summary>
          <TextField
            label="Note"
            hint="Don't include customer names or addresses."
            value={notes}
            maxLength={500}
            onChange={(event) => setNotes(event.target.value)}
          />
        </details>
      </div>

      <div className="mt-5 rounded-button bg-signal-soft p-4" role="status">
        {net === null ? (
          <p>
            Fill in the amounts above to see what this test made after costs.
          </p>
        ) : (
          <p className="flex items-center gap-2 text-section font-semibold">
            {net > 0 ? (
              <TrendingUp aria-hidden className="size-5 shrink-0 text-signal" />
            ) : (
              <TrendingDown
                aria-hidden
                className="size-5 shrink-0 text-danger-text"
              />
            )}
            {net > 0
              ? `You made ${formatCents(net)} after costs`
              : net < 0
                ? `You're down ${formatCents(-net)} after costs`
                : "You broke even"}
          </p>
        )}
      </div>

      {showErrors && hasErrors && (
        <Alert tone="error" className="mt-4">
          {howKnown === ""
            ? "Answer question 2 first."
            : (endError ?? "Say whether more customers could still come.")}
        </Alert>
      )}

      <ConfirmButton
        className="mt-5"
        title="Finish this test?"
        message={
          <p>
            You won&apos;t be able to change the results afterwards.
            {net !== null &&
              ` It ends at ${formatCents(net)} after costs, with ${plural(customers, "new customer")}.`}
          </p>
        }
        confirmLabel="Finish test"
        beforeOpen={() => {
          setShowErrors(true);
          return !hasErrors;
        }}
        onConfirm={() => {
          dispatch({
            type: "completeExperiment",
            id: experiment.id,
            result,
            endDate,
          });
          router.push(`${basePath}/experiments/${experiment.id}`);
        }}
      >
        Finish test
      </ConfirmButton>
    </Card>
  );
}
