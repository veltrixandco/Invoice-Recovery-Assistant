import { test, expect } from "@playwright/test";

test("landing page leads into registration and login", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /get paid on time\. keep the relationship\./i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /your accounts receivable command centre/i })).toBeVisible();
  await page.getByRole("banner").getByRole("link", { name: /start free workspace/i }).click();
  await expect(page.getByRole("heading", { name: /create your organization/i })).toBeVisible();
  await expect(page.getByPlaceholder("Aarav Mehta")).toBeVisible();
  await page.goto("/login");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByPlaceholder("you@company.com")).toBeVisible();
});

test("unauthenticated dashboard requests are sent to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});
