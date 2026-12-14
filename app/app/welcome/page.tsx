import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DeleteAccount } from "@/components/account/delete-account";
import { SignOutButton } from "@/components/account/sign-out-button";
import { WelcomeForm } from "@/components/account/welcome-form";
import { Logo } from "@/components/shell/logo";
import { LookSwitch } from "@/components/shell/look";
import { PageSkeleton } from "@/components/ui/display";
import { getUser } from "@/lib/dal/session";
import { loadWorkspace } from "@/lib/dal/workspace";

export const metadata: Metadata = { title: "Welcome" };

async function Welcome() {
  if (!(await getUser())) redirect("/login");
  if (await loadWorkspace()) redirect("/app");
  return (
    <>
      <div className="rounded-card border border-line bg-surface p-5 sm:p-8">
        <h1 className="text-title font-semibold">
          Tell us about your business
        </h1>
        <p className="mt-1 mb-6 text-muted">
          Next, you&apos;ll add your prices, costs and budget.
        </p>
        <WelcomeForm />
      </div>
      <SignOutButton variant="quiet" className="mt-3" />
      {/* Settings needs a business, so this is the only way out without one. */}
      <details className="px-4">
        <summary className="flex min-h-11 w-fit cursor-pointer items-center text-muted underline underline-offset-4">
          Delete your account instead
        </summary>
        <p className="text-muted">
          This removes your sign-in straight away. You can&apos;t undo it.
        </p>
        <DeleteAccount />
      </details>
    </>
  );
}

export default function Page() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
      <div className="mb-4 flex items-center justify-between gap-4">
        <Logo />
        <LookSwitch />
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <Welcome />
      </Suspense>
    </main>
  );
}
