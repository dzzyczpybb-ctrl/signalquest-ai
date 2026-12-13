import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";

/** The attempt counter in the development database. Rows clear themselves. */

const connect = (key: string) =>
  createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const server = connect(process.env.SUPABASE_SECRET_KEY!);
const visitor = connect(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

const take = async (key: string, limit: number, seconds: number) => {
  const { data, error } = await server.rpc("take_attempt", {
    p_key: key,
    p_limit: limit,
    p_seconds: seconds,
  });
  expect(error).toBeNull();
  return data;
};

describe("attempt limits", () => {
  it("allows exactly the limit, even when tries arrive together", async () => {
    const key = `test:${randomUUID()}`;
    const answers = await Promise.all(
      Array.from({ length: 30 }, () => take(key, 10, 60)),
    );
    expect(answers.filter(Boolean)).toHaveLength(10);
    expect(await take(key, 10, 60)).toBe(false);
    // Nobody else is affected.
    expect(await take(`test:${randomUUID()}`, 10, 60)).toBe(true);
  });

  it("starts again when the time is up, not before", async () => {
    const key = `test:${randomUUID()}`;
    expect(await take(key, 1, 4)).toBe(true);
    expect(await take(key, 1, 4)).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 4500));
    expect(await take(key, 1, 1)).toBe(true);
  });

  it("can't be used or read by visitors", async () => {
    const count = await visitor.rpc("take_attempt", {
      p_key: "test:visitor",
      p_limit: 1,
      p_seconds: 1,
    });
    expect(count.error?.code).toBe("42501");
    for (const db of [visitor, server]) {
      const { error } = await db.schema("private" as "public").from("rate_limits" as "businesses").select("*");
      expect(error).not.toBeNull();
    }
  });

  it("leaves Supabase's own helper closed to visitors", async () => {
    const { error } = await visitor.rpc("rls_auto_enable" as "take_attempt", {} as never);
    expect(error).not.toBeNull();
  });
});
