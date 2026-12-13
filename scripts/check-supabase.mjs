// Checks the Supabase settings in .env.local without ever printing a value.
// Run with: npm run check:supabase

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const secret = process.env.SUPABASE_SECRET_KEY ?? "";

let failed = false;
function report(ok, label, fix) {
  console.log(`${ok ? "OK  " : "FIX "} ${label}${ok ? "" : `: ${fix}`}`);
  if (!ok) failed = true;
  return ok;
}

async function accepts(path, key) {
  try {
    const response = await fetch(new URL(path, url), {
      headers: { apikey: key },
    });
    return response.ok;
  } catch {
    return false;
  }
}

const urlOk = report(
  /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url),
  "Project URL",
  "should look like https://something.supabase.co",
);
const publishableOk = report(
  publishable.startsWith("sb_publishable_"),
  "Publishable key",
  "should start with sb_publishable_",
);
const secretOk = report(
  secret.startsWith("sb_secret_"),
  "Secret key",
  "should start with sb_secret_",
);

if (urlOk && publishableOk)
  report(
    await accepts("/auth/v1/settings", publishable),
    "Supabase accepts the publishable key",
    "check the URL and key are from the same project, and that it isn't paused",
  );
if (urlOk && secretOk)
  report(
    await accepts("/auth/v1/admin/users?per_page=1", secret),
    "Supabase accepts the secret key",
    "copy the secret key again from the same project",
  );

console.log(failed ? "\nNot ready yet." : "\nReady.");
process.exitCode = failed ? 1 : 0;
