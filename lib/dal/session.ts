import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export interface SignedInUser {
  id: string;
  email: string;
  /** True if they arrived through a password reset link. */
  isRecovering: boolean;
}

/** The signed-in owner, or null. Checks the session's signature every time. */
export const getUser = cache(async (): Promise<SignedInUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;
  const { sub, email, amr } = data.claims;
  return {
    id: sub,
    email: email ?? "",
    isRecovering: (amr ?? []).some((entry) =>
      typeof entry === "string"
        ? entry === "recovery"
        : entry.method === "recovery",
    ),
  };
});
