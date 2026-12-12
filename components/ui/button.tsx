import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "quiet" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-signal text-white hover:bg-ink",
  secondary:
    "border border-muted/70 bg-surface text-ink hover:border-signal hover:bg-signal-soft",
  quiet: "text-signal hover:bg-signal-soft",
  danger: "bg-danger-text text-white hover:bg-ink",
};

function buttonClass(variant: Variant, className = "") {
  return `inline-flex min-h-11 items-center justify-center gap-2 rounded-button px-4 py-2 text-center font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`;
}

export function Button({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return (
    <button type={type} className={buttonClass(variant, className)} {...props} />
  );
}

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; className?: string }) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}
