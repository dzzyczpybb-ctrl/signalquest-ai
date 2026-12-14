import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

export function Card({
  children,
  className = "",
  as: Tag = "section",
  labelledBy,
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "li" | "article";
  labelledBy?: string;
}) {
  return (
    <Tag
      aria-labelledby={labelledBy}
      className={`rounded-card border border-line bg-surface p-4 sm:p-6 ${className}`}
    >
      {children}
    </Tag>
  );
}

export function SectionTitle({
  children,
  id,
  className = "",
}: {
  children: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <h2 id={id} className={`text-section font-semibold ${className}`}>
      {children}
    </h2>
  );
}

type Tone = "neutral" | "accent" | "gold" | "danger";

const BADGE_TONES: Record<Tone, string> = {
  neutral: "border-line bg-canvas text-muted",
  accent: "border-signal-soft bg-signal-soft text-signal",
  gold: "border-gold bg-surface text-warning-text",
  danger: "border-danger bg-surface text-danger-text",
};

export function Badge({
  children,
  tone = "neutral",
  icon: Icon,
}: {
  children: ReactNode;
  tone?: Tone;
  icon?: LucideIcon;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-button border px-2.5 py-1 text-sm font-medium whitespace-nowrap ${BADGE_TONES[tone]}`}
    >
      {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
      {children}
    </span>
  );
}

const ALERTS = {
  info: { icon: Info, box: "border-line bg-surface", mark: "text-signal" },
  success: {
    icon: CircleCheck,
    box: "border-signal bg-signal-soft",
    mark: "text-signal",
  },
  warning: {
    icon: TriangleAlert,
    box: "border-gold bg-surface",
    mark: "text-warning-text",
  },
  error: {
    icon: CircleAlert,
    box: "border-danger bg-surface",
    mark: "text-danger-text",
  },
};

export function Alert({
  tone = "info",
  title,
  children,
  className = "",
}: {
  tone?: keyof typeof ALERTS;
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  const { icon: Icon, box, mark } = ALERTS[tone];
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={`flex gap-3 rounded-card border p-4 ${box} ${className}`}
    >
      <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${mark}`} />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-muted/70 p-6 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-prose text-muted">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** A labeled number. Place inside a <dl>. */
export function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd>
        <span className="text-section font-semibold">{value}</span>
        {note && <span className="block text-sm text-muted">{note}</span>}
      </dd>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div role="status" className="animate-pulse space-y-6 motion-reduce:animate-none">
      <span className="sr-only">Loading</span>
      <div className="h-9 w-56 rounded-button bg-line" />
      <div className="h-36 rounded-card bg-line" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="h-24 rounded-card bg-line" />
        <div className="h-24 rounded-card bg-line" />
        <div className="h-24 rounded-card bg-line" />
      </div>
    </div>
  );
}
