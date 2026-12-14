/** The mark alone on narrow screens when `compact`, otherwise mark and name. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight">
      <svg viewBox="0 0 32 32" aria-hidden className="size-7 shrink-0">
        <rect width="32" height="32" rx="8" className="fill-signal" />
        <path
          d="M9 22v-4M16 22v-8M23 22V9"
          className="stroke-surface"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
      <span className={compact ? "sr-only sm:not-sr-only" : ""}>
        SignalQuest AI
      </span>
    </span>
  );
}
