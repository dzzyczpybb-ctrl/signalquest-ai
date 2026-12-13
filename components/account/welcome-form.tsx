"use client";

import { useActionState } from "react";
import { startBusiness } from "@/app/app/actions";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/display";
import { TextField } from "@/components/ui/fields";

export function WelcomeForm() {
  const [state, submit, isPending] = useActionState(startBusiness, {});
  return (
    <form action={submit} noValidate className="space-y-4">
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <TextField
        label="Business name"
        name="name"
        autoComplete="organization"
        maxLength={80}
        defaultValue={state.name}
        error={state.errors?.name}
      />
      <TextField
        label="Type of service (optional)"
        hint="Such as trash-can cleaning or lawn care."
        name="serviceType"
        maxLength={80}
        defaultValue={state.serviceType}
        error={state.errors?.serviceType}
      />
      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}
