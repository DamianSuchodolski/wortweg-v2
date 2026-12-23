// risk: #2 (context/foundation/test-plan.md) — facet: text typed before the form's script starts disappears.
// It happens on a slow connection; no request-level test can see it. The test sends nothing, so there is no cleanup.
// pattern: tests/e2e/seed.spec.ts
import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("text typed into the sign-up form before its script starts stays in the fields", async ({ page }) => {
  let heldScripts = 0;
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/_astro/*.js", async (route) => {
    heldScripts += 1;
    await released;
    await route.continue();
  });

  // The scripts are held, so the page never reaches its "load" event.
  await page.goto("/auth/signup", { waitUntil: "commit" });
  const email = page.getByLabel("Adres e-mail");
  const password = page.getByLabel("Hasło", { exact: true });
  await email.fill("anna@example.com");
  await password.fill("tajne-haslo");
  await expect.poll(() => heldScripts).toBeGreaterThan(0);

  release();
  // The button is server-rendered but only the script makes it work, so this proves that the form has started.
  await expect(async () => {
    await page.getByRole("button", { name: "Pokaż hasło" }).first().click();
    await expect(page.getByRole("button", { name: "Ukryj hasło" })).toBeVisible({ timeout: 500 });
  }).toPass();

  await expect(email).toHaveValue("anna@example.com");
  await expect(password).toHaveValue("tajne-haslo");
});
