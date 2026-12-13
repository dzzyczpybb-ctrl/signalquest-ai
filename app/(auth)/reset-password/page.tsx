import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/account/auth-form";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/display";
import { MIN_PASSWORD } from "@/lib/account/credentials";
import { getUser } from "@/lib/dal/session";
import { changePassword } from "../actions";

export const metadata: Metadata = { title: "Choose a new password" };

async function ResetForm() {
  const user = await getUser();
  if (!user?.isRecovering)
    return (
      <EmptyState
        title="You need a reset link"
        action={
          <ButtonLink href="/forgot-password">Email me a link</ButtonLink>
        }
      >
        Reset links work once and expire after an hour.
      </EmptyState>
    );
  return (
    <AuthForm
      action={changePassword}
      submitLabel="Save new password"
      pendingLabel="Saving…"
      asksEmail={false}
      password={{
        label: "New password",
        hint: `At least ${MIN_PASSWORD} characters. This signs out your other devices.`,
        autoComplete: "new-password",
      }}
    />
  );
}

export default function Page() {
  return (
    <>
      <h1 className="mb-6 text-title font-semibold">Choose a new password</h1>
      <Suspense fallback={<p role="status">Checking your link…</p>}>
        <ResetForm />
      </Suspense>
    </>
  );
}
