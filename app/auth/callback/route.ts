import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const EMAIL_TYPES: readonly string[] = ["email", "signup", "recovery"];

/**
 * Where links in emails land. `code` works only in the browser that asked for
 * the email. `token_hash` is for a custom email template and works anywhere.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") ?? "";

  const supabase = await createClient();
  let isSignedIn = false;
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    isSignedIn = !error;
  } else if (tokenHash && EMAIL_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as EmailOtpType,
    });
    isSignedIn = !error;
  }

  // Only these fixed places, so a link can't send someone to another site.
  const isReset = searchParams.get("next") === "reset" || type === "recovery";
  const path = !isSignedIn
    ? "/login?link=failed"
    : isReset
      ? "/reset-password"
      : "/app";
  return NextResponse.redirect(new URL(path, request.url));
}
