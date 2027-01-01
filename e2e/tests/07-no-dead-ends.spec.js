// 07: Every link inside the site leads somewhere, every page says what it is,
// and Back leads to the place where the reader was.
import { test, expect } from "@playwright/test";
import { show } from "./helpers.js";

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
    await expect(page, address).toHaveTitle(/Greenwashing Detector/);

    const links = await page.locator("a[href]").evaluateAll(all => all.map(link => link.getAttribute("href")));
    expect(links.filter(href => href === "#" || href === ""), address).toEqual([]);
    await expect(page.locator("a:not([href])"), address).toHaveCount(0);
    links.filter(href => href.startsWith("/")).forEach(href => waiting.push(href.split("#")[0]));
  }
  expect(seen.size).toBeGreaterThanOrEqual(START.length + 4);
});

test("an address that doesn't exist says so and leads back", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^There is no page/);
  await page.goto("/reports/no-such-report");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("There is no report at this address.");
  await page.getByRole("main").getByRole("link", { name: "See the examples" }).click();
  await expect(page).toHaveURL("/reports");
});

test("Back shows a page as it was left: what was open, and how far it was scrolled", async ({ page }) => {
  await page.goto("/compare?a=bp&b=patagonia");
  await show(page, "What we found on both");
  const details = page.getByRole("button", { name: /^Details.* of finding 1$/ }).last();   // of Patagonia
  await details.click();
  const link = page.locator("#findings").getByRole("link", { name: "Patagonia website" }).first();
  await link.scrollIntoViewIfNeeded();
  const scrolled = () => page.evaluate(() => Math.round(window.scrollY));
  const before = await scrolled();
  expect(before).toBeGreaterThan(300);

  // With the link in the bar of the report, and with the button of the browser.
  const heading = page.getByRole("heading", { level: 1 });
  const ways = [() => page.getByRole("link", { name: "Back to the comparison" }).click(), () => page.goBack()];
  for (const goBack of ways) {
    await link.click();
    await expect(heading).toHaveText(/^Patagonia/);
    // The source opens beside the report. Closed, it leads to the finding that uses it.
    await page.keyboard.press("Escape");
    await expect(page.locator("#panel")).toHaveCount(0);
    await expect(page.locator("#finding-1").getByRole("button")).toBeFocused();
    await expect(page.locator("#finding-1").getByRole("button")).toBeInViewport();
    await goBack();
    await expect(heading).toHaveText("BP and Patagonia");
    await expect(link).toBeInViewport();
    expect(Math.abs(await scrolled() - before)).toBeLessThanOrEqual(1);
  }
  await page.reload();
  await expect(link).toBeInViewport();
});

test("an address that names a part of a page opens it and leads there", async ({ page }) => {
  await page.goto("/how-it-works#rules");
  await expect(page.locator("#rules").getByText("This is not legal advice.")).toBeInViewport();
  await page.goto("/reports/bp#finding-4");
  await expect(page.locator("#finding-4")).toBeInViewport();
  await expect(page.locator("#finding-1")).not.toBeInViewport();
  await expect(page.getByRole("link", { name: "Back to search" })).toHaveAttribute("href", "/");
});
