import { isSecureSite } from "@/lib/site";

/** Public address and key. Safe in the browser; row level security protects the data. */
export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key)
    throw new Error("Supabase isn't set up. Run: npm run check:supabase");
  return { url, key };
}

/** The browser never needs to read the session, so scripts can't either. */
export const sessionCookie = {
  httpOnly: true,
  sameSite: "lax",
  secure: isSecureSite,
  path: "/",
} as const;
