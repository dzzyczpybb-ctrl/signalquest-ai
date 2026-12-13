import { defineConfig, devices } from "@playwright/test";
import { ADDRESS, CODE } from "./tests/e2e/settings";

// Runs the finished build, closed behind a made-up access code:
// npm run test:e2e
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  outputDir: "test-results",
  use: { baseURL: ADDRESS, trace: "off" },
  projects: [
    { name: "chrome", use: devices["Desktop Chrome"] },
    { name: "safari", use: devices["Desktop Safari"] },
    { name: "iphone", use: devices["iPhone 15"] },
  ],
  webServer: {
    command: "npx next start -p 3100",
    url: `${ADDRESS}/preview-access`,
    env: { PREVIEW_ACCESS_CODE: CODE },
  },
});
