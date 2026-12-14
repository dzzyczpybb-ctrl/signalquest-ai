"use client";

import { useState } from "react";
import { formatCents, formatDate } from "@/lib/format";
import type { RunningPoint } from "@/lib/workspace/totals";
import { experimentTitle } from "./experiment-bits";

/** Round dollar steps that cover the range, always including zero. */
function scaleFor(values: number[]) {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const rough = Math.max(high - low, 1000) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const first = Math.floor(low / step);
  const last = Math.ceil(high / step);
  return {
    min: first * step,
    max: last * step,
    ticks: Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step),
  };
}

const shortDate = (iso: string | null) =>
  iso ? formatDate(iso).replace(/, \d+$/, "") : "";

/**
 * What the tests have added up to, next to what was forecast. The same numbers
 * are in the results table, so the drawing is described rather than read out.
 */
export function RunningChart({ points }: { points: RunningPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const actual = [0, ...points.map(({ actualCents }) => actualCents)];
  const likely = [0, ...points.map(({ likelyCents }) => likelyCents)];
  const { min, max, ticks } = scaleFor([...actual, ...likely]);
  const x = (index: number) => (index / points.length) * 100;
  const y = (cents: number) => ((max - cents) / (max - min)) * 100;
  const line = (values: number[]) =>
    `M${values.map((value, index) => `${x(index)} ${y(value)}`).join("L")}`;
  const last = points.at(-1)!;
  const shown = active === null ? null : points[active - 1];

  return (
    <div>
      <ul className="flex flex-wrap gap-x-5 text-sm text-muted">
        <li className="flex items-center gap-2">
          <span aria-hidden className="w-5 border-t-[2.5px] border-signal" />
          Actual
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="w-5 border-t-2 border-dashed border-muted" />
          Likely forecast
        </li>
      </ul>
      <div
        role="img"
        aria-label={`Running total over ${points.length} finished tests. Actual ends at ${formatCents(last.actualCents)}, the likely forecast at ${formatCents(last.likelyCents)}.`}
        className="relative mt-4 mr-3 mb-7 ml-14 h-48"
        onPointerLeave={() => setActive(null)}
      >
        {ticks.map((cents) => (
          <div
            key={cents}
            className={`absolute inset-x-0 border-t ${cents === 0 ? "border-muted/60" : "border-line"}`}
            style={{ top: `${y(cents)}%` }}
          >
            <span className="absolute right-full -translate-y-1/2 pr-3 text-xs text-muted">
              {formatCents(cents)}
            </span>
          </div>
        ))}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible fill-none"
        >
          <path
            d={`${line(actual)}L100 ${y(0)}L0 ${y(0)}Z`}
            className="fill-signal/8"
          />
          <path
            d={line(likely)}
            vectorEffect="non-scaling-stroke"
            strokeWidth="2"
            strokeDasharray="5 5"
            className="stroke-muted"
          />
          <path
            d={line(actual)}
            vectorEffect="non-scaling-stroke"
            strokeWidth="2.5"
            strokeLinejoin="round"
            className="stroke-signal"
          />
        </svg>
        {actual.map((cents, index) => (
          <div key={index}>
            <span
              className={`absolute size-2.5 -translate-1/2 rounded-full bg-signal ring-2 ring-surface ${active === index ? "scale-125" : ""}`}
              style={{ left: `${x(index)}%`, top: `${y(cents)}%` }}
            />
            {/* Dates would overlap on long histories, so only some are written. */}
            {index % Math.ceil(points.length / 5) === 0 && (
              <span
                className="absolute top-full -translate-x-1/2 pt-2 text-xs whitespace-nowrap text-muted"
                style={{ left: `${x(index)}%` }}
              >
                {index === 0
                  ? "Start"
                  : shortDate(points[index - 1].experiment.endDate)}
              </span>
            )}
            {index > 0 && (
              <div
                className="absolute inset-y-0 -translate-x-1/2"
                style={{ left: `${x(index)}%`, width: `${100 / points.length}%` }}
                onPointerEnter={() => setActive(index)}
              />
            )}
          </div>
        ))}
        {shown && active !== null && (
          <p
            className={`pointer-events-none absolute -top-2 z-10 rounded-button bg-ink px-3 py-2 text-sm whitespace-nowrap text-surface ${active > points.length / 2 ? "-translate-x-full" : ""}`}
            style={{ left: `${x(active)}%` }}
          >
            <span className="block font-semibold">
              {experimentTitle(shown.experiment)}
            </span>
            Actual {formatCents(shown.actualCents)}, forecast{" "}
            {formatCents(shown.likelyCents)}
          </p>
        )}
      </div>
    </div>
  );
}
