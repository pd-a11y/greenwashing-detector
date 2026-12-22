// 02: The page can't be found, so the visitor pastes the text.
//
// Without a search key the analysis service can't look for the company's page.
// The site has to say so, and offer the step that still works. The database is
// down as well, so the finished report can only arrive through the copy the
// analysis service keeps in memory.
import { test, expect } from "@playwright/test";
import { MOCK, claimOf, expectReport, main } from "./helpers.js";

const COMPANY = "Aurora Textiles Group";

test("a search that can't run leads to pasting the text, and to a report", async ({ page }) => {
  await page.goto("/check");
  await page.getByLabel("Company name").fill(COMPANY);
  await page.getByRole("button", { name: "Check", exact: true }).click();

  await expect(page.getByRole("heading", { name: "The search did not run" })).toBeVisible();
  await expect(page.getByText(`we don’t know whether ${COMPANY} has a sustainability page`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();

  await page.getByRole("button", { name: "Paste the text" }).click();
  await expect(page.getByLabel("Which company said this?")).toHaveValue(COMPANY);
  await page.getByLabel("What did they say?").fill(claimOf(COMPANY));
  await page.getByRole("button", { name: "Check this claim" }).click();

  await expectReport(page, { company: COMPANY, ...MOCK });
  await expect(main(page).getByText("You pasted this")).toBeVisible();
});
