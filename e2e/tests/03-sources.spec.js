// 03: From a finding to its source, and back to the same place.
import { test, expect } from "@playwright/test";
import { sample, showDetails } from "./helpers.js";

const bp = sample("BP");

test("a source opens next to the report and closes without losing the place", async ({ page }) => {
  await page.goto("/reports/bp");
  await showDetails(page, 1);
  const link = page.locator("#finding-1 .record .srcs a").first();
  await link.scrollIntoViewIfNeeded();
  const before = (await link.boundingBox()).y;
  await link.click();

  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();
  await expect(panel.getByText(`of ${bp.evidence.length}`, { exact: false }).first()).toBeVisible();
  await expect(panel.getByRole("button", { name: "Close" })).toBeFocused();
  await expect(panel.getByRole("link", { name: "Open the original" })).toHaveAttribute("href", /^https:\/\//);

  const count = panel.locator("#panel-count");
  const first = await count.textContent();
  await panel.getByRole("button", { name: "Next" }).click();
  await expect(count).not.toHaveText(first);

  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(link).toBeFocused();
  expect(Math.abs((await link.boundingBox()).y - before)).toBeLessThan(3);
});

test("Back closes the source first, then returns to where the reader came from", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See the BP report" }).click();
  await showDetails(page, 1);
  await page.locator("#finding-1 .srcs a").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.goBack();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL("/reports/bp");

  await page.getByRole("link", { name: /^Back/ }).click();
  await expect(page).toHaveURL("/");
});
