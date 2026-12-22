// 07: Every link inside the site leads somewhere, and every page says what it is.
import { test, expect } from "@playwright/test";

const START = ["/", "/reports", "/reports/bp", "/compare", "/how-it-works", "/check"];

test("no link inside the site leads to an empty or missing page", async ({ page }) => {
  const seen = new Set();
  const waiting = [...START];
  while (waiting.length > 0) {
    const address = waiting.shift();
    if (seen.has(address)) continue;
    seen.add(address);
    await page.goto(address);
    const title = page.getByRole("heading", { level: 1 });
    await expect(title, address).toHaveCount(1);
    await expect(title, address).not.toHaveText(/^There is no (page|report)/);
    await expect(page, address).toHaveTitle(/GreenCheck/);

    const links = await page.locator("a[href]").evaluateAll(all => all.map(link => link.getAttribute("href")));
    expect(links.filter(href => href === "#" || href === ""), address).toEqual([]);
    links.filter(href => href.startsWith("/")).forEach(href => waiting.push(href.split("#")[0]));
  }
  expect(seen.size).toBeGreaterThanOrEqual(START.length + 4);
});

test("an address that doesn't exist says so and leads back", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^There is no page/);
  await page.goto("/reports/no-such-report");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("There is no report at this address.");
  await page.getByRole("main").getByRole("link", { name: "See the sample reports" }).click();
  await expect(page).toHaveURL("/reports");
});
