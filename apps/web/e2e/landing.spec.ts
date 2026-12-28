import { expect, test } from "@playwright/test";

test("landing shows the coming-soon headline in English", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Drive Coming Soon" })).toBeVisible();
});
