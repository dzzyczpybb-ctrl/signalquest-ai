import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";

const stateless = { auth: { persistSession: false, autoRefreshToken: false } };

/**
 * Deletes a user, and through the database their business and everything in it.
 * The only use of the secret key. The caller must confirm whose account it is.
 */
export async function deleteUser(userId: string) {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is missing");
  const admin = createClient(supabaseConfig().url, secret, stateless);
  return admin.auth.admin.deleteUser(userId);
}

/** Checks a password without changing the current session. */
export async function passwordIsCorrect(email: string, password: string) {
  const { url, key } = supabaseConfig();
  const { data, error } = await createClient(url, key, stateless).auth
    .signInWithPassword({ email, password });
  return !error && data.user !== null;
}
