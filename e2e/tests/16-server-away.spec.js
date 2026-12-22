// 16: With both services down, everything that needs no server still works.
import { test, expect } from "@playwright/test";
import { API, expectReport, sample } from "./helpers.js";

test("samples open, compare and survive a reload while the server is away", async ({ page }) => {
  await page.route(API, route => route.abort("connectionrefused"));

  await page.goto("/reports");
  await expect(page.getByText("The list from the server could not be loaded.")).toBeVisible();
  await page.getByRole("link", { name: "Shell", exact: true }).click();
  await expectReport(page, sample("Shell"));
  await page.reload();
  await expectReport(page, sample("Shell"));

  await page.goto("/compare?a=shell&b=patagonia");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Shell and Patagonia");
});
