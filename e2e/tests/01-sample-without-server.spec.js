// 01: A sample report needs no server.
//
// The five samples come with the site. Typing one of their names opens the
// report at once, even when both services are down.
import { test, expect } from "@playwright/test";
import { expectReport, lookUp, sample, show, watchServer } from "./helpers.js";

test("a sample report opens by name, without asking the server", async ({ page }) => {
  const calls = watchServer(page);
  const bp = sample("BP");

  await page.goto("/");
  await lookUp(page, "bp plc");

  await expect(page).toHaveURL("/reports/bp");
  await expectReport(page, bp);
  await expect(page.locator(".band")).toContainText("Example, not a live check.");

  // A whole report, not only a number.
  await expect(page.locator("#findings .pair")).toHaveCount(bp.findings.length);
  await expect(page.getByRole("heading", { name: `How we got ${bp.score}` })).toBeVisible();
  await expect(page.locator("#adds-up .part:visible")).toHaveCount(5);
  await show(page, `All ${bp.evidence.length} sources`);
  await expect(page.locator("#sources li:visible")).toHaveCount(bp.evidence.length);
  await show(page, "What we did not check");
  await expect(page.locator("#not-checked li:visible")).toHaveCount(bp.not_checked.length);
  expect(calls).toEqual([]);
});
