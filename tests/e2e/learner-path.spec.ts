// risk: #2, part of #1 (context/foundation/test-plan.md) — the path from sign-up to progress breaks in a real browser,
// or the progress is gone when the learner signs in again.
// pattern: tests/e2e/seed.spec.ts
import { test, expect } from "@playwright/test";
import { createAndOpenSet, deleteSet, newAccount, signUp } from "./helpers";

// Signing up is a part of this risk, so the test starts signed out and does not use the saved session.
test.use({ storageState: { cookies: [], origins: [] } });

const setName = `E2E droga ${crypto.randomUUID()}`;
const germanFor: Record<string, string> = { pies: "der Hund", kot: "die Katze", okno: "das Fenster" };

test.afterEach(async ({ page }) => {
  await deleteSet(page, setName);
});

test("a new learner pastes a list, finishes a session and finds the progress after signing in again", async ({
  page,
}) => {
  const account = newAccount("learner");
  const answerField = page.getByLabel("Twoja odpowiedź");
  const check = page.getByRole("button", { name: "Sprawdź" });
  const next = page.getByRole("link", { name: "Dalej" });
  // The order of words saved together is not fixed, so the answer follows from the word shown.
  const readQuestion = async () => {
    await expect(answerField).toBeVisible();
    return (await page.getByText(/^(pies|kot|okno)$/).innerText()).trim();
  };
  const expectProgress = async () => {
    const progress = page.getByRole("region", { name: "Postęp" });
    // One mistake in three first answers: "Start" and "Teraz" show the same value.
    await expect(progress.getByText("67% (2 z 3)")).toHaveCount(2);
    await expect(progress.getByText("Odpowiedziano na 3 z 3 słówek.")).toBeVisible();
  };

  // 1. Account, set and list.
  await signUp(page, account);
  await createAndOpenSet(page, setName);
  await page.getByLabel("Wklej listę słówek").fill("der Hund ; pies\ndie Katze ; kot\ndas Fenster ; okno");
  await page.getByRole("button", { name: "Pokaż podgląd" }).click();
  await page.getByRole("button", { name: "Zapisz rozpoznane (3)" }).click();
  await page.getByRole("link", { name: "Rozpocznij sesję" }).click();

  // 2. A wrong answer: the verdict shows the correct form.
  const failed = await readQuestion();
  await answerField.fill("falsch");
  await check.click();
  await expect(page.getByRole("heading", { name: "Błąd" })).toBeVisible();
  await expect(page.getByText(`Poprawna forma: ${germanFor[failed]}`)).toBeVisible();
  await next.click();

  // 3. A double click: the verdict must still be shown. Firefox sends the answer twice and shows the second reply,
  //    Chromium did not catch a verdict hidden on purpose, so this step needs both browsers.
  await answerField.fill(germanFor[await readQuestion()]);
  await check.dblclick();
  await expect(page.getByRole("heading", { name: "Poprawnie" })).toBeVisible();
  await next.click();

  // 4. The last answer is sent with the Enter key and ends the session.
  await answerField.fill(germanFor[await readQuestion()]);
  await answerField.press("Enter");
  await expect(page.getByRole("heading", { name: "Poprawnie" })).toBeVisible();
  await next.click();
  await expect(page.getByRole("heading", { name: "Na dziś koniec." })).toBeVisible();
  await expectProgress();

  // 5. The learner signs out, comes back and finds the same progress.
  await page.getByRole("button", { name: "Wyloguj się" }).click();
  await page.goto("/auth/signin");
  await page.getByLabel("Adres e-mail").fill(account.email);
  await page.getByLabel("Hasło", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await page.getByRole("link", { name: setName }).click();
  await expectProgress();
});
