// Makes a ready-to-use account for one person (such as the mentor) while public
// sign-ups are off. The founder types the email and a password here; nothing is
// printed or saved to a file, so only the founder knows the password.
// Run with: npm run mentor:account          Remove one: npm run mentor:account -- --delete
//
// Supabase's free email only reaches the project's own team, so "Change
// password" emails won't reach the mentor. To change their password, delete
// the account and make it again (their tests would be lost), or run this with
// the same email after deleting.

import { createInterface } from "node:readline/promises";
import { createClient } from "@supabase/supabase-js";

const MIN_PASSWORD = 10;
const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false } },
).auth.admin;

function stop(message) {
  console.error(message);
  process.exit(1);
}

async function ask(question) {
  const lines = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await lines.question(question);
  lines.close();
  return answer.trim();
}

/** Reads a line without showing what is typed. */
function askHidden(question) {
  return new Promise((resolve) => {
    const input = process.stdin;
    // Hide typing before showing the question, so nothing typed early shows.
    input.setRawMode(true);
    input.resume();
    input.setEncoding("utf8");
    process.stdout.write(question);
    let value = "";
    const read = (chunk) => {
      for (const key of chunk) {
        if (key === "\r" || key === "\n") {
          input.setRawMode(false);
          input.pause();
          input.off("data", read);
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (key === "\u0003") {
          process.stdout.write("\n");
          process.exit(1);
        }
        value = key === "\u007f" || key === "\b" ? value.slice(0, -1) : value + key;
      }
    };
    input.on("data", read);
  });
}

async function findUser(email) {
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.listUsers({ page, perPage: 1000 });
    if (error) stop(`Couldn't look up accounts: ${error.code}`);
    const user = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (user || data.users.length < 1000) return user;
  }
}

if (!process.stdin.isTTY) stop("Run this in a Terminal window, so you can type the answers.");

const email = await ask("Their email address: ");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) stop("That doesn't look like an email address.");

if (process.argv.includes("--delete")) {
  const user = await findUser(email);
  if (!user) stop("There's no account with that email.");
  const sure = await ask(`Delete ${email} and all its business data? Type yes to confirm: `);
  if (sure.toLowerCase() !== "yes") stop("Nothing was deleted.");
  const { error } = await admin.deleteUser(user.id);
  if (error) stop(`Not deleted: ${error.code}`);
  console.log("Account deleted.");
} else {
  if (await findUser(email)) stop("That email already has an account.");
  const password = await askHidden(
    `A password for them (at least ${MIN_PASSWORD} characters; it won't show as you type): `,
  );
  if (password.length < MIN_PASSWORD) stop(`Too short. Use at least ${MIN_PASSWORD} characters.`);
  const again = await askHidden("Type it again: ");
  if (again !== password) stop("Those didn't match. Nothing was created.");
  const { error } = await admin.createUser({ email, password, email_confirm: true });
  if (error) stop(`Not created: ${error.code}`);
  console.log(`Account created. They can sign in with ${email} and the password you chose.`);
}
