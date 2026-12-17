import type { Metadata } from "next";
import { AuthForm } from "@/components/account/auth-form";
import { TextLink } from "@/components/account/text-link";
import { MIN_PASSWORD } from "@/lib/account/credentials";
import { signUp } from "../actions";

export const metadata: Metadata = { title: "Create an account" };

export default function Page() {
  return (
    <>
      <h1 className="text-title font-semibold">Create an account</h1>
      <p className="mt-1 mb-6 text-muted">
        Save your own prices, tests and results. Only you can see them.
      </p>
      <AuthForm
        action={signUp}
        submitLabel="Create account"
        pendingLabel="Creating your account…"
        password={{
          label: "Password",
          hint: `At least ${MIN_PASSWORD} characters. A few random words work well.`,
          autoComplete: "new-password",
        }}
        done={{
          title: "Check your email",
          text: "If that address is new here, we've sent a link to confirm it. If you already have an account, sign in instead.",
        }}
      />
      <p className="mt-4 text-muted">
        By creating an account, you agree to the{" "}
        <TextLink href="/terms">terms and privacy</TextLink>.
      </p>
      <p className="text-muted">
        Already have an account? <TextLink href="/login">Sign in</TextLink>
      </p>
    </>
  );
}
