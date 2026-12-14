import type { ReactNode } from "react";

/** A labeled bar. The words carry the value, so the bar itself is decorative. */
export function Progress({
  label,
  value,
  share,
  note,
}: {
  label: ReactNode;
  value: ReactNode;
  /** From 0 to 1. Null when it can't be worked out, which leaves the bar empty. */
  share: number | null;
  note?: ReactNode;
}) {
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-x-4 text-sm">
        <span className="text-muted">{label}</span>
        <span className="font-semibold">{value}</span>
      </div>
      <div
        aria-hidden
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full rounded-full bg-signal transition-[width] motion-reduce:transition-none"
          style={{ width: `${Math.min(Math.max(share ?? 0, 0), 1) * 100}%` }}
        />
      </div>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    </div>
  );
}

/** A row of headline numbers in one card. Place `Metric`s inside. */
export function MetricStrip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className="overflow-hidden rounded-card border border-line bg-surface"
    >
      {/* Each cell draws its own top and left line. The first ones are cut off. */}
      <dl className="-mt-px -ml-px grid grid-cols-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none print:auto-cols-fr print:grid-flow-col print:grid-cols-none">
        {children}
      </dl>
    </section>
  );
}

export function Metric({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="border-t border-l border-line p-4 sm:px-6 sm:py-5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd>
        <span className="block text-2xl leading-tight font-semibold tracking-tight sm:text-[1.75rem]">
          {value}
        </span>
        {note && <span className="mt-0.5 block text-sm text-muted">{note}</span>}
      </dd>
    </div>
  );
}
