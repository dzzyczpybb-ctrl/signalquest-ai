import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/account/auth-form";
import { TextLink } from "@/components/account/text-link";
import { Alert } from "@/components/ui/display";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default function Page({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="mb-6 text-title font-semibold">Sign in</h1>
      <Suspense>
        {searchParams.then(
          ({ link }) =>
            link === "failed" && (
              <Alert
                tone="warning"
                title="That link didn't sign you in"
                className="mb-6"
              >
                It may have expired, been used already, or been opened in a
                different browser. If you were confirming your email, try
                signing in below.
              </Alert>
            ),
        )}
      </Suspense>
      <AuthForm
        action={signIn}
        submitLabel="Sign in"
        pendingLabel="Signing in…"
        password={{ label: "Password", autoComplete: "current-password" }}
        extra={
          <TextLink href="/forgot-password">Forgot your password?</TextLink>
        }
      />
      <p className="mt-4 text-muted">
        New here? <TextLink href="/signup">Create an account</TextLink>
      </p>
    </>
  );
}
