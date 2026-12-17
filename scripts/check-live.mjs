// Attacks the online preview from outside. Needs no access code or keys.
// Run with: npm run check:live -- https://your-site.vercel.app
// It uses up this connection's code tries, so wait 15 minutes before signing in.

import { request } from "node:https";

const site = new URL(process.argv[2] ?? "https://missing.invalid");
if (site.hostname === "missing.invalid" || site.protocol !== "https:") {
  console.error("Give the https address: npm run check:live -- https://...");
  process.exit(1);
}

let failed = false;
function report(ok, label, detail) {
  console.log(`${ok ? "OK  " : "FIX "} ${label}${ok ? "" : `: ${detail}`}`);
  if (!ok) failed = true;
}

/** Sends the path exactly as written. Browsers and fetch would tidy it. */
const send = (path, { method = "GET", headers = {}, body } = {}) =>
  new Promise((resolve, reject) => {
    const call = request(
      { host: site.hostname, port: site.port || 443, path, method, headers },
      (response) => {
        let text = "";
        response.on("data", (chunk) => (text += chunk));
        response.on("end", () =>
          resolve({ status: response.statusCode, headers: response.headers, text }),
        );
      },
    );
    call.on("error", reject);
    call.end(body);
  });

const isClosed = ({ status, headers, text }) =>
  !text.includes("Woodbridge") &&
  ([308, 400, 401, 403, 404].includes(status) ||
    (status === 307 && /\/preview-access$/.test(headers.location ?? "")));

const PATHS = [
  "/",
  "/demo",
  "/demo/trash-can-cleaning/neighborhoods",
  "/app",
  "/login",
  "/signup",
  "/auth/callback?code=made-up",
  "/map/irvine-zones.geojson",
  "/no-such-page",
  "//map/irvine-zones.geojson",
  "/_next/static/../../map/irvine-zones.geojson",
  "/_next/static/%2e%2e/%2e%2e/map/irvine-zones.geojson",
  "/_next/static/..%2f..%2fmap/irvine-zones.geojson",
  "/_next/image?url=%2Fmap%2Firvine-zones.geojson&w=64&q=75",
  "/c/too-short",
  "/c/AAAAAAAAAAAAAAAAAAAAAA/scan",
  "/c/sample/../../app",
  "/c/AAAAAAAAAAAAAAAAAAAAAA/../../app",
];
for (const path of PATHS) {
  const answer = await send(path);
  report(isClosed(answer), `Closed: ${path}`, `status ${answer.status}`);
}

for (const headers of [
  { cookie: "signalquest-preview=9999999999999.made-up" },
  { "x-middleware-subrequest": "proxy:proxy:proxy:proxy:proxy" },
  { "x-matched-path": "/preview-access" },
  { "x-forwarded-host": "example.com" },
  { "next-router-prefetch": "1", rsc: "1" },
]) {
  const answer = await send(PATHS[2], { headers });
  const name = Object.keys(headers)[0];
  report(isClosed(answer), `Closed to a forged ${name}`, `status ${answer.status}`);
}
const posted = await send("/login", { method: "POST", headers: { "next-action": "0" } });
report(posted.status === 401, "Closed to app actions", `status ${posted.status}`);
const sideDoor = await send("/c/AAAAAAAAAAAAAAAAAAAAAA", {
  method: "POST",
  headers: { "next-action": "0" },
});
report(sideDoor.status === 401, "Closed to app actions on scan pages", `status ${sideDoor.status}`);

// Flyer scan codes open a small public page, and nothing more.
const sample = await send("/c/sample");
report(
  sample.status === 200 && sample.text.includes("Sample page") && !sample.text.includes("Woodbridge"),
  "The sample scan page opens",
  `status ${sample.status}`,
);
const unknown = await send("/c/AAAAAAAAAAAAAAAAAAAAAA");
report(
  unknown.text.includes("find that page") && !unknown.text.includes("Woodbridge"),
  "An unknown scan code shows nothing",
  `status ${unknown.status}`,
);

const page = await send("/preview-access");
report(page.status === 200, "The access code page opens", `status ${page.status}`);
for (const [name, part] of [
  ["content-security-policy", "upgrade-insecure-requests"],
  ["strict-transport-security", "max-age"],
  ["x-frame-options", "DENY"],
  ["x-content-type-options", "nosniff"],
  ["x-robots-tag", "noindex"],
])
  report(page.headers[name]?.includes(part), `Sends ${name}`, page.headers[name]);

// A different made-up address each time. The limit must count them as one.
const answers = [];
for (let n = 0; n < 12; n++) {
  const address = `203.0.113.${n + 1}`;
  const { headers } = await send("/preview-access/enter", {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-real-ip": address,
      "x-forwarded-for": address,
    },
    body: `code=made-up-guess-${n}`,
  });
  answers.push(headers.location ?? "");
}
report(
  answers.every((location) => /problem=(code|limit)/.test(location)),
  "Turns down wrong codes",
  answers.join(" "),
);
report(
  answers.at(-1).includes("problem=limit"),
  "Stops guessing, even with a faked address",
  "visitors can dodge the limits by making up an address",
);

console.log(failed ? "\nNot safe to share yet." : "\nAll checks passed.");
process.exitCode = failed ? 1 : 0;
