// 14: Watch a company, check it again, and see what changed.
import { test, expect } from "@playwright/test";
import { MOCK, checkClaim, expectReport } from "./helpers.js";

const COMPANY = "Example Energy";

/** A report from October in this browser, 6 points below the stand-in's 72. */
const EARLIER = {
  job_id: "earlier", company_name: COMPANY, score: 66, risk_level: "High Risk",
  completed_at: "2026-10-03T09:00:00Z", source: "local", input: null,
  report: {
    id: "earlier", company_name: COMPANY, status: "completed", score: 66,
    completed_at: "2026-10-03T09:00:00Z", summary: "Goals without dates.",
    dimension_scores: {
      specificity: 15, data_consistency: 12, third_party_certification: 10,
      negative_news: 19, greenwashing_language: 10,
    },
    flags: [], evidence: [], model_used: "mock", rubric_version: "3.3",
  },
};

test("a watched company shows how its score moved, until watching stops", async ({ page }) => {
  await page.addInitScript(row => {
    if (!localStorage.getItem("gwd.analysisHistory.v1")) {
      localStorage.setItem("gwd.analysisHistory.v1", JSON.stringify([row]));
    }
  }, EARLIER);

  await page.goto("/reports/earlier");
  await page.getByRole("button", { name: "Watch", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop watching" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Stop watching" })).toBeVisible();

  await checkClaim(page, COMPANY);
  await expectReport(page, { company: COMPANY, ...MOCK });

  await page.goto("/reports");
  await expect(page.getByText("Up 6 since 3 October 2026")).toBeVisible();
  await page.getByRole("button", { name: /^Stop watching/ }).click();
  await expect(page.getByText("Up 6 since 3 October 2026")).toHaveCount(0);
});
