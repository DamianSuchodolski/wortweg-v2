import { existsSync, readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// 4321 is Astro's default preview port. E2E_PORT overrides it when that port is taken on this machine.
const PORT = Number(process.env.E2E_PORT ?? 4321);
const baseURL = `http://localhost:${PORT}`;

// The tests create accounts and sets, so they may only run against the local Supabase. The preview reads its
// address from .dev.vars.
const devVars = existsSync(".dev.vars") ? readFileSync(".dev.vars", "utf8") : "";
if (!/^SUPABASE_URL\s*=\s*"?http:\/\/(127\.0\.0\.1|localhost)[:/]/m.test(devVars)) {
  throw new Error("E2E tests need SUPABASE_URL of the local Supabase in .dev.vars (npx supabase start).");
}

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /.*\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: "playwright/.auth/user.json" },
      dependencies: ["setup"],
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"], storageState: "playwright/.auth/user.json" },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    // Without it `astro preview` started by an AI agent moves to the background and Playwright loses its server.
    env: { ASTRO_PREVIEW_BACKGROUND: "1" },
  },
});
