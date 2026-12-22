// 15: The score can be followed: the scale, the weight of a source, the rules.
import { test, expect } from "@playwright/test";
import { sample } from "./helpers.js";

test("a report shows the scale behind a part and how a source was weighed", async ({ page }) => {
  const bp = sample("BP");
  await page.goto("/reports/bp");
  const part = page.locator("#part-specificity");
  await part.getByRole("button", { name: /^Show the scale/ }).click();
  await expect(part.getByText("Slogans only.")).toBeVisible();
  await expect(part.locator(".mine")).toContainText(String(bp.parts.specificity.score));

  await page.locator("#sources li a").first().click();
  const panel = page.getByRole("dialog");
  for (const name of ["Reliability", "Recency", "Relevance"]) {
    await expect(panel.getByRole("rowheader", { name })).toBeVisible();
  }
  await expect(panel.getByRole("heading", { name: `Weight ${bp.evidence[0].weight.toFixed(2)}` })).toBeVisible();
  await expect(panel.getByText("It does not change the score.", { exact: false })).toBeVisible();
});

test("the related rules are official, linked, and not presented as part of the score", async ({ page }) => {
  await page.goto("/how-it-works");
  const rules = page.locator("section", { has: page.getByRole("heading", { name: "Related rules" }) });
  await expect(rules.getByText("not legal advice", { exact: false })).toBeVisible();
  await expect(rules.getByText("The score does not apply these rules.", { exact: false })).toBeVisible();
  const links = await rules.locator("a").evaluateAll(all => all.map(link => link.href));
  expect(links.length).toBeGreaterThanOrEqual(4);
  links.forEach(href => expect(href).toMatch(/^https:\/\/([\w-]+\.)*(europa\.eu|ifrs\.org|globalreporting\.org|ecfr\.gov|ftc\.gov)\//));
});
