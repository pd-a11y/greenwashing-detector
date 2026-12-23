// 05: When there is no result, the site says so. It never shows one anyway.
//
// The services in these tests can't fail by themselves, so the failures are
// put in between the browser and the server.
import { test, expect } from "@playwright/test";
import { MOCK, checkClaim, claimOf, expectReport, lookUp } from "./helpers.js";

test("server away: the site says so, and trying again works once it is back", async ({ page }) => {
  await page.route("**/api/analyze", route => route.abort("connectionrefused"));
  await checkClaim(page, "Aurora Textiles Group");

  await expect(page.getByRole("heading", { name: "We couldn’t reach the service" })).toBeVisible();
  await expect(page.getByText("Aurora Textiles Group was not scored.", { exact: false })).toBeVisible();
  await expect(page.locator(".band")).toHaveCount(0);

  await page.unroute("**/api/analyze");
  await page.getByRole("button", { name: "Try again" }).click();
  await expectReport(page, { company: "Aurora Textiles Group", ...MOCK });
});

test("a website turns us away: no score, but the page to open and paste from", async ({ page }) => {
  const COMPANY = "Fjordlight Power";
  const PLANET = "https://www.fjordlight.example/planet";
  await page.route("**/api/report/**", route => route.fulfill({
    json: {
      status: "failed", fail_reason: "scraping_blocked",
      events: [{ name: "scraping_blocked", data: { pages: [PLANET] } }],
    },
  }));
  await page.goto("/");
  await lookUp(page, COMPANY);

  await expect(page.getByRole("heading", { name: "The page doesn’t let us read it" })).toBeVisible();
  await expect(page.getByText("That says nothing about the company itself.", { exact: false })).toBeVisible();
  await expect(page.locator(".band")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "fjordlight.example (new tab)" })).toHaveAttribute("href", PLANET);

  await page.unroute("**/api/report/**");
  await page.getByRole("button", { name: "Paste the text" }).click();
  await expect(page.getByLabel("Which company said this?")).toHaveValue(COMPANY);
  await page.getByLabel("What did they say?").fill(claimOf(COMPANY));
  await page.getByRole("button", { name: "Check this text" }).click();
  await expectReport(page, { company: COMPANY, ...MOCK });
});

test("every model failed: no score, and no guess in its place", async ({ page }) => {
  await page.route("**/api/report/**", route => route.fulfill({
    json: { status: "failed", fail_reason: "analysis_failed", company_name: "Aurora Textiles Group" },
  }));
  await checkClaim(page, "Aurora Textiles Group");

  await expect(page.getByRole("heading", { name: "The check failed" })).toBeVisible();
  await expect(page.getByText("We never show a guess instead.", { exact: false })).toBeVisible();
  await expect(page.locator(".band")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});
