"use client";

import { Minus, Plus } from "lucide-react";
import { useId, useRef, useState } from "react";

const press = "transition duration-150 motion-safe:active:scale-95";
const stepButton = `${press} flex size-12 shrink-0 items-center justify-center rounded-button border border-muted/70 bg-surface text-ink hover:border-signal hover:text-signal disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ink disabled:active:scale-100`;

/**
 * A whole number changed with big − and + buttons, for logging on a phone.
 * The number can also be typed. It never goes below zero.
 */
export function Counter({
  label,
  hint,
  value,
  onChange,
  jumps = [],
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (value: number) => void;
  /** Extra buttons that add more at once, such as 10 and 50. */
  jumps?: number[];
}) {
  const id = useId();
  const number = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(String(value));
  // The value was changed by a button or from outside.
  if (text !== "" && Number(text) !== value) setText(String(value));

  const set = (next: number) => {
    const clean = Math.max(0, Math.round(next));
    setText(String(clean));
    onChange(clean);
    // A small pop, so a tap is noticed without looking closely.
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      number.current?.animate([{ scale: 1.15 }, { scale: 1 }], {
        duration: 200,
        easing: "ease-out",
      });
  };

  return (
    <div>
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={stepButton}
          aria-label={`One fewer: ${label}`}
          disabled={value <= 0}
          onClick={() => set(value - 1)}
        >
          <Minus aria-hidden className="size-5" />
        </button>
        <input
          ref={number}
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-describedby={hint ? `${id}-hint` : undefined}
          value={text}
          onChange={(event) => {
            const typed = event.target.value.replace(/[^0-9]/g, "");
            setText(typed);
            if (typed !== "") onChange(Math.min(Number(typed), 1_000_000));
            else onChange(0);
          }}
          onBlur={() => text === "" && setText("0")}
          className="h-12 w-20 min-w-0 rounded-button border border-muted/70 bg-surface text-center text-section font-semibold focus:border-signal"
        />
        <button
          type="button"
          className={stepButton}
          aria-label={`One more: ${label}`}
          onClick={() => set(value + 1)}
        >
          <Plus aria-hidden className="size-5" />
        </button>
        {jumps.map((jump) => (
          <button
            key={jump}
            type="button"
            className={`${press} h-12 shrink-0 rounded-button border border-muted/70 bg-surface px-3 font-medium hover:border-signal hover:text-signal`}
            aria-label={`Add ${jump}: ${label}`}
            onClick={() => set(value + jump)}
          >
            +{jump}
          </button>
        ))}
      </div>
    </div>
  );
}
