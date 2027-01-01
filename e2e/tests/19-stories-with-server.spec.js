// 19: The same kind of story on a site with a server: a company nobody has
// checked yet, from its name to a report that is kept, compared and deleted,
// and from a finding to the company's page.
//
// These tests have no search key, so the server can't look for the company's
// page. The browser sends the text of that page along instead, and names the
// pages in the answer. All that comes after it is real: the check, its
// progress, the report and where it is kept.
import { test, expect } from "@playwright/test";
import { MOCK, claimOf, expectReport, lookUp, main, sample, showDetails } from "./helpers.js";

const COMPANY = "Fjordlight Power";
const PAGES = ["https://www.fjordlight.example/planet", "https://www.fjordlight.example/targets"];
const heading = page => page.getByRole("heading", { level: 1 });
const menu = (page, name) => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name });

/** Checks as if the server had read these two pages. `source` is what it says about the finding with a quote. */
async function readPages(page, source = "Company Content") {
  await page.route("**/api/analyze", route => route.continue({
    postData: { ...route.request().postDataJSON(), manual_content: claimOf(COMPANY) },
  }));
  await page.route("**/api/report/**", async route => {
    const response = await route.fetch();
    const body = await response.json();
    const events = body.events?.map(event =>
      (event.name === "manual_content" ? { ...event, name: "page_found", data: { ...event.data, pages: PAGES } } : event));
    const flags = body.flags?.map(flag => (flag.source === "Company Content" ? { ...flag, source } : flag));
    await route.fulfill({ response, json: { ...body, events, flags } });
  });
}

test("I check a company nobody has checked, keep the report, compare it, and delete it", async ({ page }) => {
  await readPages(page);
  const secondPage = main(page).getByRole("link", { name: "page 2 of fjordlight.example (new tab)" });

  await page.goto("/");
  await lookUp(page, COMPANY);
  await expect(page.getByRole("heading", { name: `Checking ${COMPANY}` })).toBeVisible();
  await expect(page.getByText("Find the company’s page")).toBeVisible();
  await expectReport(page, { company: COMPANY, ...MOCK });
  await expect(main(page).getByText(/^Live check, /)).toBeVisible();
  await expect(main(page).getByText("0 is best, 100 is worst.")).toBeVisible();
  await expect(secondPage).toHaveAttribute("href", PAGES[1]);
  await expect(page.getByRole("heading", { name: `How we got ${MOCK.score}` })).toBeVisible();
  await expect(page.locator("#adds-up .part:visible")).toHaveCount(5);
  // One finding is about all that the company says, so it leads to both pages
  await showDetails(page, 3);
  await expect(page.locator("#finding-3 .srcs a")).toHaveText(["fjordlight.example, page 1 (new tab)", "fjordlight.example, page 2 (new tab)"]);
  const address = page.url();

  // Which is worse, this one or BP?
  await page.getByRole("link", { name: "Compare with another company" }).click();
  await expect(heading(page)).toHaveText(`${COMPANY} and BP`);
  await expect(page.getByText(`BP has the lower risk: ${sample("BP").score} against ${MOCK.score}.`)).toBeVisible();

  // The report is kept. Home shows it, it is there after a reload, and opens from the list.
  await menu(page, "Search").click();
  await expect(page.getByRole("link", { name: `${COMPANY} ${MOCK.score} High risk` })).toBeVisible();
  await menu(page, "Reports").click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Saved in this browser" })).toBeVisible();
  const row = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: `Delete the report on ${COMPANY}` }) });
  await row.getByRole("link", { name: COMPANY }).click();
  await expect(page).toHaveURL(address);
  await expectReport(page, { company: COMPANY, ...MOCK });
  await expect(secondPage).toBeVisible();
  await page.getByRole("link", { name: "Back to reports" }).click();

  // Deleted by mistake, brought back, and deleted for good.
  await row.getByRole("button", { name: /^Delete/ }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row).toHaveCount(1);
  await row.getByRole("button", { name: /^Delete/ }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Five examples" })).toBeVisible();
  await expect(row).toHaveCount(0);
});

test("I doubt a finding, and open the company's page with the words it quotes", async ({ page, context }) => {
  const address = `${PAGES[1]}#:~:text=committed%20to%20net%2Dzero`;
  await context.route("https://www.fjordlight.example/**", route => route.fulfill({
    contentType: "text/html", body: "<h1>Our targets</h1><p>We are committed to net-zero.</p>",
  }));
  await readPages(page, address);
  await page.goto("/");
  await lookUp(page, COMPANY);
  await expectReport(page, { company: COMPANY, ...MOCK });

  await showDetails(page, 3);
  const link = main(page).getByRole("link", { name: "fjordlight.example, page 2 (new tab)" });
  // With this address a browser jumps to the words and marks them. That part is up to the
  // browser: Chrome does it, but the older Chromium that runs this on GitHub stays at the top.
  await expect(link).toHaveAttribute("href", address);
  const [tab] = await Promise.all([context.waitForEvent("page"), link.click()]);
  await expect(tab.getByRole("heading", { name: "Our targets" })).toBeVisible();
  expect(tab.url()).toContain(PAGES[1]);

  // The report is still there, with the finding open
  await expect(link).toBeVisible();
});

test("I type one of the five on a site with a server, and it opens at once, without a new check", async ({ page }) => {
  let started = 0;
  page.on("request", request => { if (request.method() === "POST") started += 1; });
  await page.goto("/");
  await lookUp(page, "H & M");
  await expectReport(page, sample("H&M"));
  expect(started).toBe(0);
});
