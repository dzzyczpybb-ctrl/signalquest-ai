"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { parseNumber } from "@/lib/format";

interface FieldInfo {
  label: string;
  hint?: ReactNode;
  error?: string;
}

const CONTROL =
  "min-h-11 w-full rounded-button border bg-surface px-3 py-2 text-ink disabled:bg-canvas disabled:text-muted";

const controlClass = (error?: string) =>
  `${CONTROL} ${error ? "border-danger-text" : "border-muted/70"}`;

/** Connects a control to its label, hint and error for screen readers. */
function Field({
  label,
  hint,
  error,
  children,
}: FieldInfo & {
  children: (control: {
    id: string;
    "aria-describedby": string | undefined;
    "aria-invalid": true | undefined;
  }) => ReactNode;
}) {
  const id = useId();
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`]
    .filter(Boolean)
    .join(" ");
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      {children({
        id,
        "aria-describedby": describedBy || undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-danger-text">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  hint,
  error,
  ...props
}: FieldInfo & Omit<ComponentProps<"input">, "id" | "className">) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <input {...props} {...control} className={controlClass(error)} />
      )}
    </Field>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  ...props
}: FieldInfo & Omit<ComponentProps<"textarea">, "id" | "className">) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <textarea
          rows={3}
          {...props}
          {...control}
          className={controlClass(error)}
        />
      )}
    </Field>
  );
}

export function SelectField({
  label,
  hint,
  error,
  children,
  ...props
}: FieldInfo & Omit<ComponentProps<"select">, "id" | "className">) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <div className="relative">
          {/* Safari ignores our height on its own style of menu. */}
          <select
            {...props}
            {...control}
            className={`${controlClass(error)} appearance-none pr-10`}
          >
            {children}
          </select>
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted"
          />
        </div>
      )}
    </Field>
  );
}

type NumberKind = "money" | "whole" | "decimal";

const INVALID_TEXT: Record<NumberKind, string> = {
  money: "Enter an amount, such as 40 or 12.50.",
  whole: "Enter a whole number, such as 3.",
  decimal: "Enter a number, such as 3.",
};

function toText(value: number | null, kind: NumberKind): string {
  if (value === null) return "";
  if (kind !== "money") return String(value);
  return value % 100 === 0 ? String(value / 100) : (value / 100).toFixed(2);
}

/**
 * A number or dollar amount. Money values are cents. Blank means unknown
 * (null), which is never the same as 0.
 *
 * Pass `unknown` when the owner must either give a number or say they don't
 * know, so that a forgotten field isn't mistaken for an answer.
 */
export function NumberField({
  label,
  hint,
  error,
  value,
  onChange,
  kind = "whole",
  suffix,
  unknown,
  disabled,
}: FieldInfo & {
  value: number | null;
  onChange: (value: number | null) => void;
  kind?: NumberKind;
  suffix?: string;
  unknown?: { checked: boolean; onChange: (checked: boolean) => void };
  disabled?: boolean;
}) {
  const [text, setText] = useState(() => toText(value, kind));
  const parsed = parseNumber(text, kind);
  // The value was changed elsewhere, for example by accepting a suggestion.
  if ((parsed ?? null) !== value) setText(toText(value, kind));

  const invalid = parsed === undefined ? INVALID_TEXT[kind] : undefined;
  return (
    <div>
      <Field label={label} hint={hint} error={invalid ?? error}>
        {(control) => (
          <span className="relative block">
            {kind === "money" && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted"
              >
                $
              </span>
            )}
            <input
              {...control}
              type="text"
              inputMode={kind === "whole" ? "numeric" : "decimal"}
              autoComplete="off"
              disabled={disabled || unknown?.checked}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                onChange(parseNumber(event.target.value, kind) ?? null);
              }}
              className={`${controlClass(invalid ?? error)} ${kind === "money" ? "pl-7" : ""} ${suffix ? "pr-20" : ""}`}
            />
            {suffix && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted"
              >
                {suffix}
              </span>
            )}
          </span>
        )}
      </Field>
      {unknown && (
        <CheckboxField
          label="I don't know"
          accessibleLabel={`I don't know: ${label}`}
          checked={unknown.checked}
          onChange={(checked) => {
            if (checked) onChange(null);
            unknown.onChange(checked);
          }}
        />
      )}
    </div>
  );
}

export function CheckboxField({
  label,
  accessibleLabel,
  checked,
  onChange,
}: {
  label: string;
  accessibleLabel?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2">
      <input
        type="checkbox"
        aria-label={accessibleLabel}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-5 accent-signal"
      />
      {label}
    </label>
  );
}
