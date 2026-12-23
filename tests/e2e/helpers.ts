import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";

export interface Account {
  email: string;
  password: string;
}

/** A new learner for every run: no stored credentials, and the daily pool of new words is always unused. */
export const newAccount = (label: string): Account => ({
  email: `e2e-${label}-${randomUUID()}@example.com`,
  password: randomUUID(),
});

export async function signUp(page: Page, { email, password }: Account) {
  await page.goto("/auth/signup");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(password);
  await page.getByLabel("Powtórz hasło").fill(password);
  await page.getByRole("button", { name: "Załóż konto" }).click();
  await expect(page.getByRole("heading", { name: "Twoje zestawy" })).toBeVisible();
}

export async function createAndOpenSet(page: Page, name: string) {
  await page.goto("/sets");
  await page.getByLabel("Nazwa nowego zestawu").fill(name);
  await page.getByRole("button", { name: "Utwórz zestaw" }).click();
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

/** Cleanup through the interface: it fails when the set is still there. */
export async function deleteSet(page: Page, name: string) {
  await page.goto("/sets");
  await page.getByRole("link", { name }).click();
  await page.getByText("Ustawienia zestawu").click();
  await page.getByRole("link", { name: "Usuń zestaw" }).click();
  await page.getByRole("button", { name: "Usuń na stałe" }).click();
  await expect(page.getByText("Zestaw usunięty.")).toBeVisible();
  await expect(page.getByRole("link", { name })).toBeHidden();
}
