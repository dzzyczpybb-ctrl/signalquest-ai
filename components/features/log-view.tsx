"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { useStreets } from "@/components/map/use-streets";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Alert, Card, EmptyState, SectionTitle } from "@/components/ui/display";
import {
  NumberField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/ui/fields";
import { PageHeader } from "@/components/workspace/page-header";
import { useWorkspace } from "@/components/workspace/workspace-context";
import type { AttributionMethod } from "@/lib/engine";
import {
  UNKNOWN,
  formatCents,
  formatDate,
  formatNumber,
  plural,
  todayIso,
} from "@/lib/format";
import { newId } from "@/lib/id";
import { ATTRIBUTION_LABEL, EXPOSURE_LABEL } from "@/lib/labels";
import {
  MEASUREMENT_DAYS,
  daysRun,
  shiftTotals,
} from "@/lib/workspace/selectors";
import type {
  Experiment,
  ExperimentResult,
  Shift,
} from "@/lib/workspace/types";
import { experimentTitle } from "./experiment-bits";
import { StreetChecklist } from "./street-checklist";

/** QR codes come in a later release. */
const ATTRIBUTION_CHOICES: AttributionMethod[] = [
  "promo_code",
  "asked_customer",
  "estimate",
  "other",
];

function dateError(date: string, startDate: string): string | undefined {
  if (!date) return "Choose a date.";
  if (date > todayIso()) return "Choose today or an earlier date.";
  if (date < startDate)
    return `Choose a date on or after ${formatDate(startDate)}, when the test started.`;
}

function blankShift(): Shift {
  return {
    id: newId(),
    date: todayIso(),
    exposure: null,
    spendCents: null,
    leads: null,
    payingCustomers: null,
    notes: "",
  };
}

/** The streets done on one shift. Optional, and folded away until opened. */
function ShiftStreets({
  areaId,
  date,
  picked,
  onChange,
}: {
  areaId: string;
  date: string;
  picked: readonly string[];
  onChange: (picked: string[]) => void;
}) {
  const { state } = useWorkspace();
  const [isOpen, setIsOpen] = useState(false);
  const { shapes, hasFailed } = useStreets(isOpen ? areaId : null);
  const earlier = useMemo(
    () => new Map(state.streets?.map((street) => [street.id, street.date])),
    [state.streets],
  );
  return (
    <details
      className="rounded-button border border-line px-4"
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
    >
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-medium">
        Which streets did you do? (optional)
        <span className="shrink-0 text-sm font-normal text-muted">
          {picked.length > 0 ? `${picked.length} ticked` : "Choose"}
        </span>
      </summary>
      <div className="max-w-md pt-2 pb-4">
        {shapes ? (
          <StreetChecklist
            shapes={shapes}
            dates={new Map(picked.map((id) => [id, date]))}
            earlier={earlier}
            onToggle={(id) =>
              onChange(
                picked.includes(id)
                  ? picked.filter((other) => other !== id)
                  : [...picked, id],
              )
            }
          />
        ) : (
          <p role="status" className="text-muted">
            {hasFailed
              ? "The streets didn't load. You can still add the shift, and mark streets later under Areas."
              : "Loading the streets…"}
          </p>
        )}
      </div>
    </details>
  );
}

function ShiftSection({ experiment }: { experiment: Experiment }) {
  const { state, dispatch } = useWorkspace();
  const [streets, setStreets] = useState<string[]>([]);
  const [shift, setShift] = useState(blankShift);
  const [error, setError] = useState<string>();
  const { channel, shifts } = experiment;
  const areaId = state.neighborhoods.find(
    ({ id }) => id === experiment.neighborhoodId,
  )?.mapZoneId;
  const tracksStreets = state.streets !== undefined && channel === "flyer";
  const set = (change: Partial<Shift>) => setShift({ ...shift, ...change });

  function submit(event: FormEvent) {
    event.preventDefault();
    const problem =
      dateError(shift.date, experiment.startDate!) ??
      ([
        shift.exposure,
        shift.spendCents,
        shift.leads,
        shift.payingCustomers,
      ].every((value) => value === null)
        ? "Enter at least one number for this shift."
        : undefined);
    setError(problem);
    if (problem) return;
    dispatch({
      type: "saveShift",
      id: experiment.id,
      shift: { ...shift, notes: shift.notes.trim() },
    });
    if (streets.length > 0)
      dispatch({ type: "markStreets", ids: streets, date: shift.date });
    setStreets([]);
    setShift(blankShift());
  }

  return (
    <Card labelledBy="shift-title">
      <SectionTitle id="shift-title">Log a shift</SectionTitle>
      <p className="mt-1 text-muted">
        Quick notes at the end of the day. Leave anything you don&apos;t know
        blank.
      </p>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <div className="col-span-2 lg:col-span-1">
            <TextField
              label="Date"
              type="date"
              value={shift.date}
              min={experiment.startDate ?? undefined}
              max={todayIso()}
              onChange={(event) => set({ date: event.target.value })}
            />
          </div>
          {channel !== "digital_ad" && (
            <NumberField
              label={channel === "flyer" ? "Homes reached" : "Offers made"}
              value={shift.exposure}
              onChange={(exposure) => set({ exposure })}
            />
          )}
          <NumberField
            label="Spent"
            kind="money"
            value={shift.spendCents}
            onChange={(spendCents) => set({ spendCents })}
          />
          <NumberField
            label="Enquiries"
            value={shift.leads}
            onChange={(leads) => set({ leads })}
          />
          <NumberField
            label="New customers"
            value={shift.payingCustomers}
            onChange={(payingCustomers) => set({ payingCustomers })}
          />
        </div>
        {tracksStreets && areaId && (
          <ShiftStreets
            areaId={areaId}
            date={shift.date}
            picked={streets}
            onChange={setStreets}
          />
        )}
        <TextField
          label="Notes (optional)"
          hint="Don't include names or addresses."
          value={shift.notes}
          maxLength={300}
          onChange={(event) => set({ notes: event.target.value })}
        />
        {error && <Alert tone="error">{error}</Alert>}
        <Button type="submit" variant="secondary">
          Add shift
        </Button>
      </form>

      {shifts.length > 0 && (
        <div className="mt-6 border-t border-line pt-4">
          <h3 className="font-semibold">
            {plural(shifts.length, "shift")} logged
          </h3>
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
                        item.exposure !== null &&
                          `${formatNumber(item.exposure)} reached`,
                        item.spendCents !== null &&
                          `${formatCents(item.spendCents)} spent`,
                        item.leads !== null &&
                          plural(item.leads, "enquiry", "enquiries"),
                        item.payingCustomers !== null &&
                          plural(item.payingCustomers, "new customer"),
                        item.notes,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <ConfirmButton
                    variant="quiet"
                    aria-label={`Delete the shift on ${formatDate(item.date)}`}
                    title="Delete this shift?"
                    message={`This removes the shift you logged on ${formatDate(item.date)}.${tracksStreets ? " Streets you marked stay covered." : ""}`}
                    confirmLabel="Delete shift"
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
        </div>
      )}
    </Card>
  );
}

type AmountKey =
  | "marketingSpendCents"
  | "extraCostsCents"
  | "exposure"
  | "leads"
  | "payingCustomers"
  | "revenueCents"
  | "directCostsCents";

const BLANK_RESULT: ExperimentResult = {
  status: "draft",
  marketingSpendCents: null,
  extraCostsCents: null,
  exposure: null,
  leads: null,
  payingCustomers: null,
  revenueCents: null,
  directCostsCents: null,
  attribution: null,
  notes: "",
};

function FinalResults({ experiment }: { experiment: Experiment }) {
  const { dispatch, isSaved, basePath } = useWorkspace();
  const router = useRouter();
  const { channel, forecast, shifts } = experiment;
  const startDate = experiment.startDate!;

  const [draft, setDraft] = useState(experiment.result ?? BLANK_RESULT);
  const [unknown, setUnknown] = useState<Partial<Record<AmountKey, boolean>>>(
    {},
  );
  const [attribution, setAttribution] = useState<
    AttributionMethod | "unknown" | ""
  >(experiment.result?.attribution ?? "");
  const [endDate, setEndDate] = useState(todayIso);
  const [showErrors, setShowErrors] = useState(false);
  const [savedDraft, setSavedDraft] = useState(false);

  const result: ExperimentResult = {
    ...draft,
    attribution:
      attribution === "unknown" || attribution === "" ? null : attribution,
    notes: draft.notes.trim(),
  };
  const amountKeys: AmountKey[] = [
    "payingCustomers",
    "leads",
    ...(channel === "digital_ad" ? [] : (["exposure"] as const)),
    "revenueCents",
    "directCostsCents",
    "marketingSpendCents",
    "extraCostsCents",
  ];
  const isMissing = (key: AmountKey) => draft[key] === null && !unknown[key];
  const endDateError = dateError(endDate, startDate);
  const hasErrors =
    amountKeys.some(isMissing) || attribution === "" || Boolean(endDateError);
  const days = daysRun(startDate, endDate);

  function change(next: Partial<ExperimentResult>) {
    setDraft({ ...draft, ...next });
    setSavedDraft(false);
  }

  function fillFromShifts() {
    const { exposure, spendCents, leads, payingCustomers } =
      shiftTotals(shifts);
    change({
      exposure: exposure ?? draft.exposure,
      marketingSpendCents: spendCents ?? draft.marketingSpendCents,
      leads: leads ?? draft.leads,
      payingCustomers: payingCustomers ?? draft.payingCustomers,
    });
    setUnknown({});
  }

  const amount = (
    key: AmountKey,
    label: string,
    hint?: string,
    kind: "money" | "whole" = "money",
  ) => (
    <NumberField
      label={label}
      hint={hint}
      kind={kind}
      value={draft[key]}
      error={
        showErrors && isMissing(key)
          ? 'Enter a number, or tick "I don\'t know".'
          : undefined
      }
      onChange={(value) => change({ [key]: value })}
      unknown={{
        checked: unknown[key] ?? false,
        onChange: (checked) => setUnknown({ ...unknown, [key]: checked }),
      }}
    />
  );

  return (
    <Card labelledBy="final-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <SectionTitle id="final-title">Final results</SectionTitle>
          <p className="mt-1 max-w-prose text-muted">
            Totals for the whole test. Only count customers who came from it.
          </p>
        </div>
        {shifts.length > 0 && (
          <Button variant="secondary" onClick={fillFromShifts}>
            Fill in from shifts
          </Button>
        )}
      </div>

      <div className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {amount("payingCustomers", "New paying customers", undefined, "whole")}
        {amount("leads", "Enquiries", "Everyone who got in touch.", "whole")}
        {channel !== "digital_ad" &&
          amount(
            "exposure",
            EXPOSURE_LABEL[channel],
            `Planned ${formatNumber(forecast.plannedExposure)}.`,
            "whole",
          )}
        {amount(
          "revenueCents",
          "Revenue from them",
          "What these customers paid you during the test.",
        )}
        {amount(
          "directCostsCents",
          "Direct costs to serve them",
          "Supplies, fuel and paid help.",
        )}
        {amount(
          "marketingSpendCents",
          "Marketing spend",
          `Planned ${formatCents(forecast.marketingSpendCents)}.`,
        )}
        {amount(
          "extraCostsCents",
          "One-off extra costs",
          `Planned ${formatCents(forecast.extraCostsCents)}.`,
        )}
      </div>

      <div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
        <SelectField
          label="How do you know they came from this test?"
          value={attribution}
          error={
            showErrors && attribution === "" ? "Choose an answer." : undefined
          }
          hint={
            ["estimate", "other", "unknown"].includes(attribution)
              ? "We'll save this result, but won't use it to improve estimates."
              : undefined
          }
          onChange={(event) => {
            setAttribution(event.target.value as typeof attribution);
            setSavedDraft(false);
          }}
        >
          <option value="">Choose one</option>
          {ATTRIBUTION_CHOICES.map((value) => (
            <option key={value} value={value}>
              {ATTRIBUTION_LABEL[value]}
            </option>
          ))}
          <option value="unknown">I don&apos;t know</option>
        </SelectField>
        <TextField
          label="End date"
          type="date"
          value={endDate}
          min={startDate}
          max={todayIso()}
          error={endDateError}
          onChange={(event) => setEndDate(event.target.value)}
        />
        <div className="sm:col-span-2">
          <TextAreaField
            label="Notes (optional)"
            hint="Don't include customer names or addresses."
            value={draft.notes}
            maxLength={500}
            onChange={(event) => change({ notes: event.target.value })}
          />
        </div>
      </div>

      {showErrors && hasErrors && (
        <Alert tone="error" title="Not finished yet" className="mt-4">
          Fill in the fields marked above. You can also save a draft and come
          back later.
        </Alert>
      )}
      <div role="status">
        {savedDraft && isSaved && (
          <Alert tone="success" className="mt-4">
            Draft saved.
          </Alert>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <ConfirmButton
          title="Finish this test?"
          message={
            <>
              <p>You won&apos;t be able to change the results afterwards.</p>
              {days !== null && days < MEASUREMENT_DAYS && (
                <p className="mt-2 text-warning-text">
                  It has only run for {plural(days, "day")} of{" "}
                  {MEASUREMENT_DAYS}. Finishing early may miss customers who
                  sign up later.
                </p>
              )}
              {result.payingCustomers === null && (
                <p className="mt-2 text-warning-text">
                  New customers are marked {UNKNOWN.toLowerCase()}, so this
                  result can&apos;t improve your estimates.
                </p>
              )}
            </>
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
        <Button
          variant="secondary"
          onClick={() => {
            dispatch({ type: "saveDraftResult", id: experiment.id, result });
            setSavedDraft(true);
            setShowErrors(false);
          }}
        >
          Save draft
        </Button>
      </div>
    </Card>
  );
}

export function LogView({ id }: { id: string }) {
  const { state, basePath } = useWorkspace();
  const experiment = state.experiments.find((item) => item.id === id);

  if (experiment?.status !== "running")
    return (
      <>
        <PageHeader title="Log results" />
        <EmptyState
          title={
            experiment?.status === "planned"
              ? "This test hasn't started yet"
              : "There's nothing to log here"
          }
          action={
            <ButtonLink
              href={
                experiment
                  ? `${basePath}/experiments/${experiment.id}`
                  : `${basePath}/history`
              }
            >
              {experiment ? "Open this test" : "View all results"}
            </ButtonLink>
          }
        >
          You can log results while a test is running.
        </EmptyState>
      </>
    );

  return (
    <>
      <PageHeader title="Log results">
        {experimentTitle(experiment)}, started{" "}
        {formatDate(experiment.startDate)}
      </PageHeader>
      <div className="space-y-6">
        <ShiftSection experiment={experiment} />
        <FinalResults experiment={experiment} />
      </div>
    </>
  );
}
