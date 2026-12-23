import { test as setup } from "@playwright/test";
import { newAccount, signUp } from "./helpers";

setup("sign up once and save the session", async ({ page }) => {
  await signUp(page, newAccount("setup"));
  await page.context().storageState({ path: "playwright/.auth/user.json" });
});
