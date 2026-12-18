/** The mark alone on narrow screens when `compact`, otherwise mark and name. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight">
      <svg viewBox="0 0 32 32" aria-hidden className="size-7 shrink-0">
        <rect width="32" height="32" rx="8" className="fill-signal" />
        {/* Four neighborhood blocks; the filled one is the area you test. */}
        <g className="fill-none stroke-surface" strokeWidth="2.2">
          <rect x="7.75" y="7.75" width="7.25" height="7.25" rx="1.8" />
          <rect x="7.75" y="17" width="7.25" height="7.25" rx="1.8" />
          <rect x="17" y="17" width="7.25" height="7.25" rx="1.8" />
        </g>
        <rect x="17" y="7.75" width="7.25" height="7.25" rx="1.8" className="fill-surface" />
      </svg>
      <span className={compact ? "sr-only sm:not-sr-only" : ""}>
        SignalQuest AI
      </span>
    </span>
  );
}
