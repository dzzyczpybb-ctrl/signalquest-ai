"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/display";
import { TextField } from "@/components/ui/fields";
import type { AuthFormState } from "@/lib/account/credentials";

/** The one form behind sign-up, sign-in and both password reset steps. */
export function AuthForm({
  action,
  submitLabel,
  pendingLabel,
  asksEmail = true,
  password,
  extra,
  done,
}: {
  action: (state: AuthFormState, form: FormData) => Promise<AuthFormState>;
  submitLabel: string;
  pendingLabel: string;
  asksEmail?: boolean;
  /** Leave out to ask for an email address only. */
  password?: {
    label: string;
    hint?: string;
    autoComplete: "current-password" | "new-password";
  };
  /** Shown between the fields and the button. */
  extra?: ReactNode;
  /** Replaces the form once it has worked. */
  done?: { title: string; text: ReactNode };
}) {
  const [state, submit, isPending] = useActionState(action, {});

  if (state.isDone && done)
    return (
      <div role="status">
        <Alert tone="success" title={done.title}>
          {done.text}
        </Alert>
      </div>
    );

  return (
    <form action={submit} noValidate className="space-y-4">
      {state.message && <Alert tone="error">{state.message}</Alert>}
      {asksEmail && (
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state.email}
          error={state.errors?.email}
        />
      )}
      {password && (
        <TextField
          label={password.label}
          hint={password.hint}
          name="password"
          type="password"
          autoComplete={password.autoComplete}
          error={state.errors?.password}
        />
      )}
      {extra}
      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? pendingLabel : submitLabel}
      </Button>
    </form>
  );
}
