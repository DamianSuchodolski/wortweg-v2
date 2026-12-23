// risk: #2 (context/foundation/test-plan.md) — facet: a pasted list is lost between the preview and the save.
// The pattern for every later spec: locators by role and label, own data, waiting for state, cleanup that is checked.
import { test, expect } from "@playwright/test";
import { createAndOpenSet, deleteSet } from "./helpers";

let setName = "";

test.beforeEach(() => {
  setName = `E2E lista ${crypto.randomUUID()}`;
});

test.afterEach(async ({ page }) => {
  await deleteSet(page, setName);
});

test("a pasted list survives the preview, the save and opening the set again", async ({ page }) => {
  const list = "der Hund ; pies\nohne Semikolon\ndie Katze ; kot";
  const pasteField = page.getByLabel("Wklej listę słówek");
  await createAndOpenSet(page, setName);

  await pasteField.fill(list);
  await page.getByRole("button", { name: "Pokaż podgląd" }).click();

  // The preview explains every line and keeps the whole list for the save.
  const preview = page.getByRole("region", { name: "Podgląd" });
  await expect(preview.getByText("Rozpoznane: 2, odrzucone: 1")).toBeVisible();
  await expect(preview.getByRole("row", { name: /ohne Semikolon.*brak średnika/ })).toBeVisible();
  await expect(pasteField).toHaveValue(list);

  // The line that was not recognized stays in the field to be corrected.
  await page.getByRole("button", { name: "Zapisz rozpoznane (2)" }).click();
  await expect(page.getByText("Zapisane słówka: 2")).toBeVisible();
  await expect(pasteField).toHaveValue("ohne Semikolon");

  // A new visit reads the words from the database, not from the answer to the form.
  await page.goto("/sets");
  await page.getByRole("link", { name: setName }).click();
  const words = page.getByRole("region", { name: "Słówka (2)" });
  await expect(words.getByText("der Hund — pies")).toBeVisible();
  await expect(words.getByText("die Katze — kot")).toBeVisible();
});
