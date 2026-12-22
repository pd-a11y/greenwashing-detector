// 12: Two reports side by side.
import { test, expect } from "@playwright/test";
import { MOCK, checkClaim, expectReport, main, sample, show } from "./helpers.js";

const pick = (page, company) => page.getByRole("checkbox", { name: `Pick ${company} to compare` });
const compare = page => page.getByRole("button", { name: "Compare" }).click();
/** Where something is in the whole page, however far it is scrolled. */
const placeOf = locator => locator.evaluate(element => element.getBoundingClientRect().top + window.scrollY);
const PARTS = ["Unclear goals", "Facts that differ", "No outside check", "Bad news", "Big words"];

test("two picks in Reports become a comparison with a conclusion", async ({ page }) => {
  const [bp, patagonia] = [sample("BP"), sample("Patagonia")];
  await page.goto("/reports");
  const top = await placeOf(page.getByRole("link", { name: "Shell" }));
  await pick(page, "BP").check();
  await expect(page.getByText("Pick one more to compare.", { exact: false })).toBeVisible();
  await pick(page, "Patagonia").check();
  // Picking must not move the list under the finger.
  expect(await placeOf(page.getByRole("link", { name: "Shell" }))).toBe(top);

  await compare(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("BP and Patagonia");
  await expect(page.getByText(`Patagonia has the lower risk: ${patagonia.score} against ${bp.score}.`)).toBeVisible();
  for (const part of PARTS) await expect(main(page).getByText(part).first()).toBeVisible();
  await show(page, "What we found on both");
  for (const report of [bp, patagonia]) {
    await expect(main(page).getByText(report.findings[0].record.short).first()).toBeVisible();
  }
});

test("picks survive a reload, and a third one replaces the first", async ({ page }) => {
  await page.goto("/reports");
  await pick(page, "BP").check();
  await pick(page, "Shell").check();
  await page.reload();
  await expect(pick(page, "BP")).toBeChecked();
  await expect(pick(page, "Shell")).toBeChecked();

  await pick(page, "Tesla").check();
  await expect(pick(page, "BP")).not.toBeChecked();
  await expect(page.getByText("Shell and Tesla")).toBeVisible();

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
});

test("the pair compared last opens again, and earlier ones are listed", async ({ page }) => {
  const heading = page.getByRole("heading", { level: 1 });
  const menu = page.getByRole("navigation").getByRole("link", { name: "Compare" });
  const earlier = page.getByRole("link", { name: "Shell and Tesla" });
  await page.goto("/compare?a=shell&b=tesla");
  await expect(heading).toHaveText("Shell and Tesla");
  await expect(earlier).toHaveCount(0);
  await page.goto("/compare?a=bp&b=hm");
  await expect(earlier).toBeVisible();

  await page.goto("/reports");
  await menu.click();
  await expect(heading).toHaveText("BP and H&M");
  await earlier.click();
  await expect(heading).toHaveText("Shell and Tesla");
  await expect(page.getByRole("link", { name: "BP and H&M" })).toBeVisible();

  await page.getByRole("button", { name: "Clear this list" }).click();
  await expect(page.getByRole("heading", { name: "Compared before" })).toHaveCount(0);
  await page.goto("/");
  await menu.click();
  await expect(heading).toHaveText("BP and Patagonia");
});

test("two checks of one company show what changed, not who is worse", async ({ page }) => {
  for (let run = 0; run < 2; run += 1) {
    await checkClaim(page, "Solvane Materials");
    await expectReport(page, { company: "Solvane Materials", ...MOCK });
  }
  await page.goto("/reports");
  const picks = pick(page, "Solvane Materials");
  await picks.nth(0).check();
  await picks.nth(1).check();
  await compare(page);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Solvane Materials, two checks");
  await expect(page.getByText("The score stayed the same, 72.", { exact: false })).toBeVisible();
  await expect(page.getByText(/resolved/i)).toHaveCount(0);
});
