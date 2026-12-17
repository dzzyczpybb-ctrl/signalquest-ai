import "server-only";
import { randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { scanPath, type FlyerLink } from "@/lib/scans/shared";
import { siteUrl } from "@/lib/site";
import { getUser } from "./session";

/** Logs only the kind of problem, never what the owner typed. */
function logProblem(action: string, code: string | undefined) {
  console.error(`Database: ${action} failed (${code ?? "unknown"})`);
}

const toLink = (row: {
  token: string;
  contact: string;
  scan_days: { day: string; scans: number }[];
}): FlyerLink => ({
  url: `${siteUrl}${scanPath(row.token)}`,
  contact: row.contact,
  days: row.scan_days
    .map(({ day, scans }) => ({ day, scans }))
    .sort((a, b) => a.day.localeCompare(b.day)),
});

/**
 * A test's scan code and counts, as its owner. With `create`, a planned or
 * running test that has no code gets one. Null if there is none, or the test
 * isn't the signed-in owner's.
 */
export async function flyerLink(
  experimentId: string,
  create: boolean,
): Promise<FlyerLink | null> {
  if (!(await getUser())) return null;
  const supabase = await createClient();
  const read = () =>
    supabase
      .from("scan_links")
      .select("token, contact, scan_days(day, scans)")
      .eq("experiment_id", experimentId)
      .maybeSingle();

  const found = await read();
  if (found.error) {
    logProblem("reading a scan code", found.error.code);
    return null;
  }
  if (found.data || !create) return found.data && toLink(found.data);

  // Row level security only shows the owner's own tests.
  const test = await supabase
    .from("experiments")
    .select("business_id, status")
    .eq("id", experimentId)
    .maybeSingle();
  if (test.error || !test.data) return null;
  if (test.data.status !== "planned" && test.data.status !== "running") return null;

  const made = await supabase.from("scan_links").insert({
    experiment_id: experimentId,
    business_id: test.data.business_id,
    token: randomBytes(16).toString("base64url"),
  });
  // Two tabs may make one at once. The second simply reads the first one's.
  if (made.error && made.error.code !== "23505") {
    logProblem("making a scan code", made.error.code);
    return null;
  }
  const again = await read();
  return again.data ? toLink(again.data) : null;
}

/** Saves the contact line printed on a test's flyer. */
export async function saveFlyerContact(
  experimentId: string,
  contact: string,
): Promise<boolean> {
  if (!(await getUser())) return false;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scan_links")
    .update({ contact })
    .eq("experiment_id", experimentId)
    .select("experiment_id");
  if (error) logProblem("saving a flyer contact", error.code);
  return !error && data.length === 1;
}
