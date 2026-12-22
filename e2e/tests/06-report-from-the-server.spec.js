// 06: A row in Reports opens the whole report.
//
// The list from the server holds five fields per report. Opening a row has to
// fetch the rest. The list is the only thing put in here by hand, because it
// comes from the database and that is down in these tests.
import { test, expect } from "@playwright/test";
import { MOCK, expectReport, main, seed } from "./helpers.js";

const COMPANY = "Meridian Foods";

test("a report that is only on the server opens in full, and Back leads to the list", async ({ page }) => {
  const id = await seed(page, COMPANY);
  await page.route("**/api/history", route => route.fulfill({
    json: { results: [{
      job_id: id, company_name: COMPANY, score: 72, risk_level: "High Risk", completed_at: "2026-07-02T05:00:00Z",
    }] },
  }));

  await page.goto("/");
  await page.getByRole("navigation").getByRole("link", { name: "Reports" }).click();
  await expect(page.getByRole("heading", { name: "Also on the server" })).toBeVisible();
  await page.getByRole("link", { name: COMPANY }).click();

  await expect(page).toHaveURL(`/reports/${id}`);
  await expectReport(page, { company: COMPANY, ...MOCK });
  await expect(main(page).getByText("[MOCK MODE]", { exact: false })).toBeVisible();
  await expect(main(page).getByText("[MOCK] Company claims a 15% reduction", { exact: false })).toBeVisible();

  await page.getByRole("link", { name: "Back to reports" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
});
