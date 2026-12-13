import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";
import type { Database } from "./database.types";

const stateless = { auth: { persistSession: false, autoRefreshToken: false } };

export function secretKey() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is missing");
  return secret;
}

// The secret key does only the two jobs below. It can't read business data.
const adminClient = () =>
  createClient<Database>(supabaseConfig().url, secretKey(), stateless);

/**
 * Deletes a user, and through the database their business and everything in it.
 * The caller must confirm whose account it is.
 */
export async function deleteUser(userId: string) {
  return adminClient().auth.admin.deleteUser(userId);
}

/** Counts a try. Use isWithinLimit, which scrambles who it was. */
export async function takeAttempt(key: string, limit: number, seconds: number) {
  return adminClient().rpc("take_attempt", {
    p_key: key,
    p_limit: limit,
    p_seconds: seconds,
  });
}

/** Checks a password without changing the current session. */
export async function passwordIsCorrect(email: string, password: string) {
  const { url, key } = supabaseConfig();
  const { data, error } = await createClient(url, key, stateless).auth
    .signInWithPassword({ email, password });
  return !error && data.user !== null;
}
