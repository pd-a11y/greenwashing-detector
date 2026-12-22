// 04: Nothing typed, nothing sent.
import { test, expect } from "@playwright/test";
import { watchServer } from "./helpers.js";

test("an empty name is explained at the field, until it is filled in", async ({ page }) => {
  const calls = watchServer(page);
  await page.goto("/");
  const field = page.getByLabel("Company name");
  await page.getByRole("button", { name: "Check", exact: true }).click();

  const message = page.getByText("Enter a company name.");
  await expect(message).toBeVisible();
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute("aria-invalid", "true");

  // It stays until the problem is solved, however long that takes.
  await page.waitForTimeout(4000);
  await expect(message).toBeVisible();
  await field.pressSequentially("E");
  await expect(message).toBeHidden();
  expect(calls).toEqual([]);
});
