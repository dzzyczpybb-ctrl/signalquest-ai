import "server-only";
import { connection } from "next/server";
import { readScanPage, recordScan } from "@/lib/supabase/admin";
import { offerSchema, type Offer } from "./shared";

/** What a scan code's page shows, or null for an unknown code. */
export async function readOffer(token: string): Promise<Offer | null> {
  // Each scan needs today's details. Waiting for a real visit also stops a
  // practice render from starting a database call it would then cancel.
  await connection();
  const { data, error } = await readScanPage(token);
  if (error) {
    console.error(`Scans: reading a page failed (${error.code || "unknown"})`);
    throw new Error("The offer didn't load");
  }
  if (data === null) return null;
  const offer = offerSchema.safeParse(data);
  return offer.success ? offer.data : null;
}

/** Adds one scan for `day` if the test is running. */
export async function countScan(token: string, day: string): Promise<void> {
  const { error } = await recordScan(token, day);
  if (error) console.error(`Scans: counting failed (${error.code || "unknown"})`);
}
