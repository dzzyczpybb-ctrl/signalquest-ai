import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { sessionCookie, supabaseConfig } from "./config";
import type { Database } from "./database.types";

/** Acts as the signed-in owner, so row level security applies. One per request. */
export async function createClient() {
  // Checking a session reads the clock, so it must wait for a real request.
  await io();
  const store = await cookies();
  const { url, key } = supabaseConfig();
  return createServerClient<Database>(url, key, {
    cookieOptions: sessionCookie,
    cookies: {
      getAll: () => store.getAll(),
      setAll(changes) {
        try {
          for (const { name, value, options } of changes)
            store.set(name, value, options);
        } catch {
          // Pages can't set cookies. proxy.ts has already refreshed the session.
        }
      },
    },
  });
}
