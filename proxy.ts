import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  GATE_COOKIE,
  GATE_PATH,
  isGateRequest,
  passIsValid,
  previewGate,
} from "@/lib/security/preview-gate";
import { sessionCookie, supabaseConfig } from "@/lib/supabase/config";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function proxy(request: NextRequest) {
  return stopAtGate(request) ?? (await refreshSession(request));
}

/** Turns away anyone without a preview pass. Null means they may continue. */
function stopAtGate(request: NextRequest): NextResponse | null {
  const gate = previewGate();
  if (gate.state === "off") return null;
  if (gate.state === "broken") {
    console.error("Preview: PREVIEW_ACCESS_CODE is missing or too short");
    return new NextResponse("This preview isn't set up yet.", {
      status: 503,
      headers: NO_STORE,
    });
  }
  const { pathname } = request.nextUrl;
  if (
    isGateRequest(request.method, pathname) ||
    passIsValid(gate.code, request.cookies.get(GATE_COOKIE)?.value)
  )
    return null;
  if (request.method !== "GET" && request.method !== "HEAD")
    return new NextResponse("Enter the preview access code first.", {
      status: 401,
      headers: NO_STORE,
    });
  return NextResponse.redirect(new URL(GATE_PATH, request.url), {
    headers: NO_STORE,
  });
}

/**
 * Keeps the session fresh and sends people to the right page early. This is a
 * convenience: every page and action checks the session again for itself.
 */
async function refreshSession(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const needsAccount = pathname === "/app" || pathname.startsWith("/app/");
  const isSignIn = pathname === "/login" || pathname === "/signup";
  let response = NextResponse.next({ request });
  // The demo and landing page stay out, so they work even if accounts are down.
  if (!needsAccount && !isSignIn && pathname !== "/reset-password")
    return response;

  const { url, key } = supabaseConfig();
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
  const target =
    needsAccount && !data ? "/login" : isSignIn && data ? "/app" : null;

  // Server Actions are POST requests. They answer for themselves.
  if (!target || request.method !== "GET") return response;

  const redirect = NextResponse.redirect(new URL(target, request.url), {
    headers: NO_STORE,
  });
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

// Everything but the built scripts and styles, which the access code page needs
// and which hold no data. Map files and the demo are behind the code too.
export const config = { matcher: ["/((?!_next/static/).*)"] };
