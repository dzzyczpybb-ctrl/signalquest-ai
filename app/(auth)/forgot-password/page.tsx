import type { Metadata } from "next";
import { AuthForm } from "@/components/account/auth-form";
import { TextLink } from "@/components/account/text-link";
import { requestReset } from "../actions";

export const metadata: Metadata = { title: "Reset your password" };

export default function Page() {
  return (
    <>
      <h1 className="text-title font-semibold">Reset your password</h1>
      <p className="mt-1 mb-6 text-muted">
        We&apos;ll email you a link to choose a new one.
      </p>
      <AuthForm
        action={requestReset}
        submitLabel="Email me a link"
        pendingLabel="Sending…"
        done={{
          title: "Check your email",
          text: "If that address has an account, a reset link is on its way. Open it in this browser.",
        }}
      />
      <p className="mt-4">
        <TextLink href="/login">Back to sign in</TextLink>
      </p>
    </>
  );
}
