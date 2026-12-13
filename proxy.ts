import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { sessionCookie, supabaseConfig } from "@/lib/supabase/config";

/**
 * Keeps the session fresh and sends people to the right page early. This is a
 * convenience: every page and action checks the session again for itself.
 */
export async function proxy(request: NextRequest) {
  const { url, key } = supabaseConfig();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookieOptions: sessionCookie,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(changes, headers) {
        for (const { name, value } of changes) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of changes)
          response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers))
          response.headers.set(name, value);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();

  const { pathname } = request.nextUrl;
  const needsAccount = pathname === "/app" || pathname.startsWith("/app/");
  const isSignIn = pathname === "/login" || pathname === "/signup";
  const target =
    needsAccount && !data ? "/login" : isSignIn && data ? "/app" : null;

  // Server Actions are POST requests. They answer for themselves.
  if (!target || request.method !== "GET") return response;

  const redirect = NextResponse.redirect(new URL(target, request.url));
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

// The demo and landing page stay out, so they work even if accounts are down.
export const config = {
  matcher: ["/app/:path*", "/login", "/signup", "/reset-password"],
};
