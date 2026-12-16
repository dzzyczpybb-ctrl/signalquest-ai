"use client";

import { useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Alert, Card, SectionTitle } from "@/components/ui/display";
import {
  CheckboxField,
  NumberField,
  SelectField,
  TextField,
} from "@/components/ui/fields";
import { PageHeader } from "@/components/workspace/page-header";
import { useWorkspace } from "@/components/workspace/workspace-context";
import {
  contributionOverMonths,
  lifetimeContribution,
  resolveEconomics,
  type BillingCycle,
  type EconomicsIssue,
  type OneTimePlan,
  type RecurringPlan,
} from "@/lib/engine";
import { formatCents } from "@/lib/format";
import { CYCLE_LABEL, ECONOMICS_TEXT } from "@/lib/labels";
import type { Business } from "@/lib/workspace/types";

const RANKING_CHOICES = [
  {
    months: 1,
    label: "First 30 days",
    hint: "The default. Counts one month of each regular customer.",
  },
  {
    months: 3,
    label: "First 3 months",
    hint: "Counts up to 3 months, if they usually stay that long.",
  },
] as const;

const BLANK_ONE_TIME: OneTimePlan = { revenueCents: null, directCostCents: null };
const BLANK_RECURRING: RecurringPlan = {
  revenuePerCycleCents: null,
  directCostPerCycleCents: null,
  cycle: "monthly",
  expectedRetentionMonths: null,
};

function BusinessForm({
  business,
  onSave,
}: {
  business: Business;
  onSave: (business: Business) => void;
}) {
  const [draft, setDraft] = useState(business);
  // Remembered so that unticking a box by mistake doesn't lose the numbers.
  const [oneTimePlan, setOneTimePlan] = useState(
    business.economics.oneTime ?? BLANK_ONE_TIME,
  );
  const [recurringPlan, setRecurringPlan] = useState(
    business.economics.recurring ?? BLANK_RECURRING,
  );
  const [sells, setSells] = useState({
    oneTime: business.economics.oneTime !== null,
    recurring: business.economics.recurring !== null,
  });
  const [submitted, setSubmitted] = useState(false);

  const { limits } = draft;
  const economics = {
    oneTime: sells.oneTime ? oneTimePlan : null,
    recurring: sells.recurring ? recurringPlan : null,
    recurringShare: draft.economics.recurringShare,
  };
  const resolved = resolveEconomics(economics);
  const issues = resolved.ok ? [] : resolved.issues;
  const issue = (code: EconomicsIssue) =>
    submitted && issues.includes(code) ? ECONOMICS_TEXT[code] : undefined;

  const budgetError =
    submitted && limits.budgetCents === null
      ? "Enter the most you'd spend on one test."
      : undefined;
  const nameError =
    submitted && draft.name.trim() === ""
      ? "Enter your business name."
      : undefined;
  // Three months only differs from 30 days for customers who keep paying.
  const rankingMonths = sells.recurring ? (limits.rankingMonths ?? 1) : 1;
  const rankingError =
    submitted &&
    rankingMonths === 3 &&
    recurringPlan.expectedRetentionMonths === null
      ? "Enter how long customers usually stay above, or compare on 30 days."
      : undefined;
  const zipError =
    submitted && draft.zip !== "" && !/^\d{5}$/.test(draft.zip)
      ? "Enter a 5-digit ZIP code, or leave this blank."
      : undefined;

  const set = (change: Partial<Business>) => setDraft({ ...draft, ...change });
  const setLimits = (change: Partial<Business["limits"]>) =>
    set({ limits: { ...limits, ...change } });

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    const zipIsValid = draft.zip === "" || /^\d{5}$/.test(draft.zip);
    const isReady =
      resolved.ok &&
      limits.budgetCents !== null &&
      zipIsValid &&
      !(rankingMonths === 3 && recurringPlan.expectedRetentionMonths === null);
    if (!isReady || draft.name.trim() === "") return;
    onSave({
      ...draft,
      name: draft.name.trim(),
      economics,
      limits: { ...limits, rankingMonths },
    });
  }

  const firstMonth = resolved.ok
    ? contributionOverMonths(resolved.value, 1)
    : null;
  const lifetime = resolved.ok ? lifetimeContribution(resolved.value) : null;
  const hasErrors =
    issues.length > 0 || budgetError || nameError || zipError || rankingError;

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <Card labelledBy="about-title">
        <SectionTitle id="about-title">Your business</SectionTitle>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <TextField
            label="Business name"
            value={draft.name}
            maxLength={80}
            error={nameError}
            onChange={(event) => set({ name: event.target.value })}
          />
          <TextField
            label="Type of service"
            value={draft.serviceType}
            maxLength={80}
            onChange={(event) => set({ serviceType: event.target.value })}
          />
          <TextField
            label="ZIP code (optional)"
            inputMode="numeric"
            value={draft.zip}
            maxLength={5}
            error={zipError}
            onChange={(event) => set({ zip: event.target.value.trim() })}
          />
          <NumberField
            label="How far you travel (optional)"
            kind="decimal"
            suffix="miles"
            value={draft.radiusMiles}
            onChange={(radiusMiles) => set({ radiusMiles })}
          />
        </div>
      </Card>

      <Card labelledBy="customers-title">
        <SectionTitle id="customers-title">
          What a customer is worth
        </SectionTitle>
        <p className="mt-1 max-w-prose text-muted">
          Direct costs are what you spend to do the work: supplies, fuel and
          paid help. Include regular travel here, because it repeats.
        </p>
        {issue("no_plan") && (
          <Alert tone="error" className="mt-4">
            {issue("no_plan")}
          </Alert>
        )}

        <div className="mt-4 border-t border-line pt-2">
          <CheckboxField
            label="I do one-time jobs"
            checked={sells.oneTime}
            onChange={(oneTime) => setSells({ ...sells, oneTime })}
          />
          {sells.oneTime && (
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <NumberField
                label="Price for one job"
                kind="money"
                value={oneTimePlan.revenueCents}
                error={issue("one_time_revenue_missing")}
                onChange={(revenueCents) =>
                  setOneTimePlan({ ...oneTimePlan, revenueCents })
                }
              />
              <NumberField
                label="Direct cost for one job"
                kind="money"
                value={oneTimePlan.directCostCents}
                error={issue("one_time_cost_missing")}
                onChange={(directCostCents) =>
                  setOneTimePlan({ ...oneTimePlan, directCostCents })
                }
              />
            </div>
          )}
        </div>

        <div className="mt-4 border-t border-line pt-2">
          <CheckboxField
            label="I have recurring customers"
            checked={sells.recurring}
            onChange={(recurring) => setSells({ ...sells, recurring })}
          />
          {sells.recurring && (
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <SelectField
                label="How often you bill"
                value={recurringPlan.cycle}
                onChange={(event) =>
                  setRecurringPlan({
                    ...recurringPlan,
                    cycle: event.target.value as BillingCycle,
                  })
                }
              >
                {Object.entries(CYCLE_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
              <NumberField
                label="How long they usually stay"
                hint="Leave blank if you don't know. Longer-term estimates need this."
                kind="decimal"
                suffix="months"
                value={recurringPlan.expectedRetentionMonths}
                error={issue("retention_invalid")}
                onChange={(expectedRetentionMonths) =>
                  setRecurringPlan({ ...recurringPlan, expectedRetentionMonths })
                }
              />
              <NumberField
                label="Price each time you bill"
                kind="money"
                value={recurringPlan.revenuePerCycleCents}
                error={issue("recurring_revenue_missing")}
                onChange={(revenuePerCycleCents) =>
                  setRecurringPlan({ ...recurringPlan, revenuePerCycleCents })
                }
              />
              <NumberField
                label="Direct cost for that period"
                kind="money"
                value={recurringPlan.directCostPerCycleCents}
                error={issue("recurring_cost_missing")}
                onChange={(directCostPerCycleCents) =>
                  setRecurringPlan({ ...recurringPlan, directCostPerCycleCents })
                }
              />
            </div>
          )}
        </div>

        {sells.oneTime && sells.recurring && (
          <div className="mt-4 border-t border-line pt-4 sm:w-1/2 sm:pr-2">
            <NumberField
              label="New customers who choose recurring"
              hint="Your best estimate, out of every 100."
              suffix="%"
              value={
                economics.recurringShare === null
                  ? null
                  : Math.round(economics.recurringShare * 100)
              }
              error={
                issue("recurring_share_missing") ??
                issue("recurring_share_invalid")
              }
              onChange={(percent) =>
                set({
                  economics: {
                    ...draft.economics,
                    recurringShare: percent === null ? null : percent / 100,
                  },
                })
              }
            />
          </div>
        )}

        {firstMonth !== null && (
          <p className="mt-4 rounded-card bg-signal-soft p-4">
            A new customer is worth about{" "}
            <strong>{formatCents(Math.round(firstMonth))}</strong> in the first
            30 days
            {economics.recurring &&
              (lifetime === null
                ? "."
                : ` and ${formatCents(Math.round(lifetime))} over the time they stay.`)}
            {!economics.recurring && "."} That&apos;s after direct costs, and
            it&apos;s an estimate.
          </p>
        )}

        {sells.recurring && (
          <fieldset className="mt-6">
            <legend className="font-medium">How far ahead to compare tests</legend>
            <p className="text-sm text-muted">
              Regular customers keep paying, so a longer view can favor tests
              that bring more of them. Shorter is more cautious.
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {RANKING_CHOICES.map((choice) => (
                <label
                  key={choice.months}
                  className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-button border px-4 py-3 ${
                    rankingMonths === choice.months
                      ? "border-signal ring-1 ring-signal"
                      : "border-muted/70"
                  }`}
                >
                  <input
                    type="radio"
                    name="ranking-months"
                    checked={rankingMonths === choice.months}
                    onChange={() => setLimits({ rankingMonths: choice.months })}
                    className="mt-0.5 size-5 shrink-0 accent-signal"
                  />
                  <span>
                    <span className="block">{choice.label}</span>
                    <span className="block text-sm text-muted">
                      {choice.hint}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {rankingError && (
              <p className="mt-2 text-sm text-danger-text">{rankingError}</p>
            )}
          </fieldset>
        )}
      </Card>

      <Card labelledBy="limits-title">
        <SectionTitle id="limits-title">Your limits</SectionTitle>
        <p className="mt-1 text-muted">
          We never recommend a test that goes past these.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <NumberField
            label="Marketing budget"
            hint="The most you'd spend on one test."
            kind="money"
            value={limits.budgetCents}
            error={budgetError}
            onChange={(budgetCents) => setLimits({ budgetCents })}
          />
          <NumberField
            label="New customers you can take on"
            hint="In a month. Leave blank if you don't know."
            value={limits.capacityNewCustomers}
            onChange={(capacityNewCustomers) =>
              setLimits({ capacityNewCustomers })
            }
          />
          <NumberField
            label="Most you're willing to lose"
            hint="Optional. Includes the chance that nobody signs up."
            kind="money"
            value={limits.lossLimitCents}
            onChange={(lossLimitCents) => setLimits({ lossLimitCents })}
          />
        </div>
      </Card>

      {submitted && hasErrors && (
        <Alert tone="error" title="Not saved yet">
          Fix the fields marked above, then save again.
        </Alert>
      )}
      <Button type="submit">Save changes</Button>
    </form>
  );
}

export function SettingsView() {
  const { state, dispatch, isSaved, reset } = useWorkspace();
  const [saved, setSaved] = useState<Business | null>(null);

  return (
    <>
      <PageHeader title="Settings">
        Your prices, costs and limits. Changing these doesn&apos;t change
        forecasts you&apos;ve already saved.
      </PageHeader>

      <div className="space-y-6">
        <BusinessForm
          // Start again from the stored values after a save or reset.
          key={JSON.stringify(state.business)}
          business={state.business}
          onSave={(business) => {
            dispatch({ type: "saveBusiness", business });
            setSaved(business);
          }}
        />
        <div role="status">
          {saved &&
            isSaved &&
            JSON.stringify(saved) === JSON.stringify(state.business) && (
              <Alert tone="success">Your changes are saved.</Alert>
            )}
        </div>

        {reset && (
          <Card labelledBy="demo-title">
            <SectionTitle id="demo-title">Demo data</SectionTitle>
            <p className="mt-1 max-w-prose text-muted">
              Everything you change stays in this browser. Resetting removes
              your changes and brings back the starting data.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <ConfirmButton
                variant="secondary"
                title="Reset this demo?"
                message="This removes every change you've made to this demo, including tests and results. You can't undo it."
                confirmLabel="Reset demo"
                confirmVariant="danger"
                onConfirm={() => {
                  setSaved(null);
                  reset();
                }}
              >
                Reset this demo
              </ConfirmButton>
              <ButtonLink href="/demo" variant="quiet">
                Switch demo
              </ButtonLink>
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
