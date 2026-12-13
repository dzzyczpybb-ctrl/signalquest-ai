"use client";

import { useActionState, useEffect } from "react";
import { deleteAccount } from "@/app/app/actions";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";
import { leaveDeletedAccount } from "./load-fresh";

export function DeleteAccount() {
  const [state, submit, isPending] = useActionState(deleteAccount, {});

  useEffect(() => {
    if (state.isDone) leaveDeletedAccount();
  }, [state.isDone]);

  return (
    <form action={submit} noValidate className="mt-4 max-w-sm space-y-4">
      <TextField
        label="Your password"
        hint="So nobody else can delete your account."
        name="password"
        type="password"
        autoComplete="current-password"
        error={state.error}
      />
      <Button
        type="submit"
        variant="danger"
        disabled={isPending || state.isDone}
      >
        {isPending ? "Deleting…" : "Delete my account for good"}
      </Button>
    </form>
  );
}
