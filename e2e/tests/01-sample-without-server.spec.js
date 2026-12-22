// 01: A sample report needs no server.
//
// The five samples come with the site. Typing one of their names opens the
// report at once, even when both services are down.
import { test, expect } from "@playwright/test";
import { expectReport, sample, watchServer } from "./helpers.js";

test("a sample report opens by name, without asking the server", async ({ page }) => {
  const calls = watchServer(page);
  const bp = sample("BP");

  await page.goto("/");
  await page.getByLabel("Company name").fill("bp plc");
  await page.getByRole("button", { name: "Check", exact: true }).click();

  await expect(page).toHaveURL("/reports/bp");
  await expectReport(page, bp);
  await expect(page.locator(".band")).toContainText("Sample report, not a live check.");

  // A whole report, not only a number.
  await expect(page.locator("#findings .pair")).toHaveCount(bp.findings.length);
  await expect(page.locator("#adds-up .part")).toHaveCount(5);
  await expect(page.locator("#sources li")).toHaveCount(bp.evidence.length);
  await expect(page.getByRole("heading", { name: "What this report did not check" })).toBeVisible();
  expect(calls).toEqual([]);
});
