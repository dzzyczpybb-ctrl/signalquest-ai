"use client";

import { MEASUREMENT_DAYS } from "@/lib/workspace/selectors";

const CHOICES = [
  {
    value: true,
    label: "No, it's over",
    hint: "It will help future guesses.",
  },
  {
    value: false,
    label: "Maybe, more could still sign up",
    hint: "It's saved, but won't change future guesses.",
  },
] as const;

/**
 * Asked when a test finishes before its measurement period. Late sign-ups
 * would make a test stopped early look worse than it was, so it only teaches
 * the app if the owner says it's really over (mentor review, 2026-12-16).
 */
export function EndedEarlyQuestion({
  days,
  value,
  onChange,
  showError,
}: {
  days: number;
  value: boolean | null;
  onChange: (value: boolean) => void;
  showError: boolean;
}) {
  return (
    <fieldset className="mt-3">
      <legend className="font-medium">
        It ran {days} of {MEASUREMENT_DAYS} days. Could more customers still
        come from it?
      </legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {CHOICES.map((choice) => (
          <label
            key={String(choice.value)}
            className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-button border px-4 py-3 ${
              value === choice.value
                ? "border-signal ring-1 ring-signal"
                : "border-muted/70"
            }`}
          >
            <input
              type="radio"
              name="ended-early"
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
              className="mt-0.5 size-5 shrink-0 accent-signal"
            />
            <span>
              <span className="block">{choice.label}</span>
              <span className="block text-sm text-muted">{choice.hint}</span>
            </span>
          </label>
        ))}
      </div>
      {showError && value === null && (
        <p className="mt-2 text-sm text-danger-text">Choose an answer.</p>
      )}
    </fieldset>
  );
}

/** Whether a test that ran `days` days needs the question. */
export const endedEarly = (days: number | null): days is number =>
  days !== null && days < MEASUREMENT_DAYS;
