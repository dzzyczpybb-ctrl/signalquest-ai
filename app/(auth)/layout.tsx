import Link from "next/link";
import { Logo } from "@/components/shell/logo";
import { LookSwitch } from "@/components/shell/look";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="flex min-h-11 items-center rounded-button">
          <Logo />
        </Link>
        <LookSwitch />
      </div>
      <div className="mt-4 rounded-card border border-line bg-surface p-5 sm:p-8">
        {children}
      </div>
    </main>
  );
}
