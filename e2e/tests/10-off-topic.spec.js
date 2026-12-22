// 10: A text that is not about the environment is turned away, not scored.
//
// This began with a homework PDF that got a confident greenwashing score.
import { test, expect } from "@playwright/test";
import { checkClaim } from "./helpers.js";

test("a recipe gets no score, and the visitor can edit the text", async ({ page }) => {
  const recipe = "Cream the butter and sugar, fold in flour and cocoa, bake at 180C for " +
    "35 minutes, then cool on a wire rack before icing generously.";
  await checkClaim(page, "Sweet Crumbs Bakery", recipe);

  await expect(page.getByRole("heading", { name: "Nothing to score" })).toBeVisible();
  await expect(page.getByText("too little about the environment", { exact: false })).toBeVisible();
  await expect(page.locator(".band")).toHaveCount(0);

  await page.getByRole("button", { name: "Edit the text" }).click();
  await expect(page.getByLabel("What did they say?")).toHaveValue(recipe);
});
