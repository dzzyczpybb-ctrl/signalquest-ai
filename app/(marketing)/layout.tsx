import Link from "next/link";
import { Logo } from "@/components/shell/logo";
import { LookSwitch } from "@/components/shell/look";
import { ButtonLink } from "@/components/ui/button";

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            className="flex min-h-11 items-center rounded-button"
          >
            <Logo compact />
          </Link>
          <div className="flex items-center gap-2">
            <ButtonLink href="/login" variant="secondary">
              Sign in
            </ButtonLink>
            <LookSwitch />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {children}
      </main>
      <footer className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-6 text-sm text-muted sm:px-6">
          SignalQuest AI is in development. Forecasts are estimates based on what
          you enter, not promises of new customers.
        </p>
      </footer>
    </>
  );
}
