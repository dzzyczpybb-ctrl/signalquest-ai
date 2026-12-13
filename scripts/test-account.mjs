// Creates a made-up, already confirmed account in the development project, and
// saves its sign-in details to .env.test.local, which git ignores.
// Run with: npm run test:account          Delete it: npm run test:account -- --delete

import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const FILE = ".env.test.local";
const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false } },
).auth.admin;

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (process.argv.includes("--delete")) {
  const id = existsSync(FILE)
    ? readFileSync(FILE, "utf8").match(/^TEST_USER_ID=(.+)$/m)?.[1]
    : undefined;
  if (!id) stop("There's no test account to delete.");
  const { error } = await admin.deleteUser(id);
  if (error && error.code !== "user_not_found") stop(`Not deleted: ${error.code}`);
  rmSync(FILE);
  console.log("Test account deleted.");
} else {
  if (existsSync(FILE))
    stop(`You already have a test account. Its details are in ${FILE}.`);
  const email = `test-${randomBytes(4).toString("hex")}@example.com`;
  const password = randomBytes(9).toString("hex");
  const { data, error } = await admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) stop(`Not created: ${error.code}`);
  writeFileSync(
    FILE,
    `TEST_USER_ID=${data.user.id}\nTEST_EMAIL=${email}\nTEST_PASSWORD=${password}\n`,
  );
  console.log(`Test account created. Its sign-in details are in ${FILE}.`);
}
