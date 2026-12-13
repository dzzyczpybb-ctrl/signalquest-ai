"use client";

import { useActionState, useEffect } from "react";
import { startBusiness } from "@/app/app/actions";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/display";
import { TextField } from "@/components/ui/fields";
import { loadFresh } from "./load-fresh";

export function WelcomeForm() {
  const [state, submit, isPending] = useActionState(startBusiness, {});

  // The router remembers that this owner had no business and would send them
  // back here, so start with a fresh page.
  useEffect(() => {
    if (state.isDone) loadFresh("/app/settings");
  }, [state.isDone]);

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
      <Button
        type="submit"
        disabled={isPending || state.isDone}
        className="w-full"
      >
        {isPending || state.isDone ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}
