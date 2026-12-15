import type { CSSProperties } from "react";
import { formatCents, formatNumber } from "@/lib/format";

/**
 * Forecast range with the actual result marked on it. Every value is written
 * out beside the marks, so the drawing itself is decorative.
 */
export function RangeBar({
  label,
  low,
  base,
  high,
  actual,
  money = false,
}: {
  label: string;
  low: number;
  base: number;
  high: number;
  actual: number | null;
  money?: boolean;
}) {
  const format = money ? formatCents : formatNumber;
  const forecast = [low, high].sort((a, b) => a - b);
  const points = [...forecast, ...(actual === null ? [] : [actual]), 0];
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  const at = (value: number) => ((value - min) / span) * 100;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-semibold">{label}</h3>
        <p>
          <span className="text-muted">Actual </span>
          <span className="text-section font-semibold">{format(actual)}</span>
        </p>
      </div>
      <div aria-hidden className="relative mx-2 my-3 h-5">
        <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
        <div
          className="absolute top-1/2 h-2 min-w-1 -translate-y-1/2 rounded-full bg-muted/40"
          style={{
            left: `${at(forecast[0])}%`,
            width: `${at(forecast[1]) - at(forecast[0])}%`,
          }}
        />
        <div
          className="absolute top-1/2 h-4 w-0.5 -translate-1/2 bg-muted"
          style={{ left: `${at(base)}%` }}
        />
        {actual !== null && (
          <div
            className="absolute top-1/2 size-4 -translate-1/2 rounded-full bg-signal ring-2 ring-surface motion-safe:animate-glide print:animate-none"
            style={
              {
                left: `${at(actual)}%`,
                "--glide-from": `${at(base)}%`,
              } as CSSProperties
            }
          />
        )}
      </div>
      <p className="text-sm text-muted">
        Forecast: {format(low)} low, {format(base)} likely, {format(high)} high
      </p>
    </div>
  );
}

/** Explains the marks. Show once above a group of range bars. */
export function RangeLegend() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
      <li className="flex items-center gap-2">
        <span aria-hidden className="h-2 w-6 rounded-full bg-muted/40" />
        Forecast, low to high
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className="h-4 w-0.5 bg-muted" />
        Likely
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className="size-3 rounded-full bg-signal" />
        Actual result
      </li>
    </ul>
  );
}
