import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * A normal form post rather than a Server Action, so the browser loads a fresh
 * page and nothing from this account stays in memory on a shared computer.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  const path = request.nextUrl.searchParams.has("deleted")
    ? "/account-deleted"
    : "/login";
  return NextResponse.redirect(new URL(path, request.url), 303);
}
