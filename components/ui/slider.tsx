import { useId } from "react";

/** A labeled slider. The value is always written out beside the label. */
export function Slider({
  label,
  hint,
  value,
  usual,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  /** Where the slider started. It must land exactly on a step. */
  usual: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <span className="font-semibold">
          {format(value)}
          {value !== usual && (
            <span className="font-normal text-muted"> (was {format(usual)})</span>
          )}
        </span>
      </div>
      <input
        id={id}
        type="range"
        // Steps count from the lowest value, so $43.40 stays $43.40, not $43.
        min={usual < 0 ? usual : usual % step}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        aria-describedby={hint && `${id}-hint`}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-11 w-full cursor-pointer accent-signal"
      />
      {hint && (
        <p id={`${id}-hint`} className="-mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
