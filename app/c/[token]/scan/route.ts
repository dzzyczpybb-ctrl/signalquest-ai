import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { TOKEN_PATTERN } from "@/lib/scans/shared";
import { countScan } from "@/lib/scans/server";
import { isWithinLimit, visitorAddress } from "@/lib/security/rate-limit";

const NO_STORE = { "Cache-Control": "private, no-store" };
const bodySchema = z.object({ day: z.iso.date() });

/**
 * Public: counts one scan of a flyer's code. Stores only the day's total. The
 * address is used, scrambled, to limit repeats, and is never kept with a count.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/c/[token]/scan">) {
  const answer = (status: number) => new NextResponse(null, { status, headers: NO_STORE });
  const { token } = await ctx.params;
  if (!TOKEN_PATTERN.test(token)) return answer(404);

  // Only the scan page itself reports scans, not another site's script.
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return answer(403);

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return answer(400);

  const address = await visitorAddress();
  if (
    (await isWithinLimit("scan", `${address}:${token}`)) &&
    (await isWithinLimit("scan-any", address))
  )
    await countScan(token, body.data.day);
  // The same answer either way, so nobody can tell what was counted.
  return answer(204);
}
