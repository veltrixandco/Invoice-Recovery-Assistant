import { test, expect } from "@playwright/test";

test("landing page leads into registration and login", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /accounts receivable/i })).toBeVisible();
  await page.getByRole("link", { name: /start free workspace/i }).click();
  await expect(page.getByRole("heading", { name: /create your organization/i })).toBeVisible();
  await expect(page.getByPlaceholder("Aarav Mehta")).toBeVisible();
  await page.getByRole("link", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel(/email/i)).toBeVisible();
});

test("unauthenticated dashboard requests are sent to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});
