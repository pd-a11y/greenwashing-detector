// 11: A finished check is kept, in this browser and in the server's memory.
import { test, expect } from "@playwright/test";
import { API, MOCK, checkClaim, expectReport, seed } from "./helpers.js";

test("a check that finished here is saved in this browser and opens without the server", async ({ page }) => {
  await checkClaim(page, "Aster Renewables");
  await expectReport(page, { company: "Aster Renewables", ...MOCK });

  await page.route(API, route => route.abort("connectionrefused"));
  await page.goto("/reports");
  await expect(page.getByRole("heading", { name: "Saved in this browser" })).toBeVisible();
  await page.getByRole("link", { name: "Aster Renewables" }).click();
  await expectReport(page, { company: "Aster Renewables", ...MOCK });
  await page.reload();
  await expectReport(page, { company: "Aster Renewables", ...MOCK });
});

test("a report made elsewhere is listed although the database is down", async ({ page }) => {
  await seed(page, "Borealis Shipping");
  await page.goto("/reports");
  await expect(page.getByText("The last ten reports made on this server, whoever ran them.")).toBeVisible();
  await page.getByRole("link", { name: "Borealis Shipping" }).first().click();
  await expectReport(page, { company: "Borealis Shipping", ...MOCK });
});

test("a deleted report can be brought back", async ({ page }) => {
  await checkClaim(page, "Aster Renewables");
  await expectReport(page, { company: "Aster Renewables", ...MOCK });
  await page.route("**/api/history", route => route.fulfill({ json: { results: [] } }));
  await page.goto("/reports");

  const link = page.getByRole("link", { name: "Aster Renewables" });
  await page.getByRole("button", { name: /^Delete/ }).click();
  await expect(link).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(link).toHaveCount(1);
});
