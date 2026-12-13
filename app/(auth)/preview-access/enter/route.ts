import { NextResponse, type NextRequest } from "next/server";
import {
  codeMatches,
  createPass,
  GATE_COOKIE,
  GATE_PATH,
  GATE_SECONDS,
  previewGate,
} from "@/lib/security/preview-gate";
import { isWithinLimit, visitorAddress } from "@/lib/security/rate-limit";
import { sessionCookie } from "@/lib/supabase/config";

/**
 * A plain route instead of a Server Action. It is open to everyone, and a route
 * can't be used to reach the app's other actions.
 */
export async function POST(request: NextRequest) {
  const leave = (path: string) =>
    NextResponse.redirect(new URL(path, request.url), {
      status: 303,
      headers: { "Cache-Control": "private, no-store" },
    });

  const gate = previewGate();
  if (gate.state !== "on") return leave("/");
  if (!(await isWithinLimit("preview-code", await visitorAddress())))
    return leave(`${GATE_PATH}?problem=limit`);

  const typed = await request.formData().then(
    (form) => form.get("code"),
    () => null,
  );
  if (typeof typed !== "string" || !codeMatches(gate.code, typed))
    return leave(`${GATE_PATH}?problem=code`);

  const response = leave("/");
  response.cookies.set(GATE_COOKIE, createPass(gate.code), {
    ...sessionCookie,
    maxAge: GATE_SECONDS,
  });
  return response;
}
