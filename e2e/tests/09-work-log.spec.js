// 09: While a check runs, the page shows what really happened, and nothing else.
// The visitor can go and read something else meanwhile.
import { test, expect } from "@playwright/test";
import { MOCK, checkClaim, expectReport, main } from "./helpers.js";

const goTo = (page, name) => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name }).click();
const runLine = page => page.getByRole("complementary", { name: "Your check" });

test("the steps, the model and the scale come from the run itself", async ({ page }) => {
  // Hold the last answer back, so the page of the running check can be read.
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route("**/api/report/**", async route => {
    const response = await route.fetch();
    const body = await response.json();
    if (body.status === "completed") {
      const events = body.events;
      await Promise.race([held, new Promise(resolve => setTimeout(resolve, 1))]);
      if (!release.done) return route.fulfill({ json: { id: body.id, status: "processing", company_name: body.company_name, events } });
    }
    return route.fulfill({ response });
  });
  await checkClaim(page, "Nordwind Energy");

  await expect(page.getByRole("heading", { name: "Checking Nordwind Energy" })).toBeVisible();
  await expect(page.getByText("Not scored yet")).toBeVisible();
  await expect(page.getByText("Read your text")).toBeVisible();
  await expect(page.getByText(/characters read/)).toBeVisible();
  await expect(page.getByText(/Scored by mock/)).toBeVisible();

  release.done = true;
  release();
  await expectReport(page, { company: "Nordwind Energy", ...MOCK });
  await expect(main(page).getByText(/^Live report, .*Scored by mock.*scale v3\.3\.$/)).toBeVisible();
});

test("a check goes on after a reload, and Cancel gives the text back", async ({ page }) => {
  await page.route("**/api/report/**", route => route.fulfill({ json: { status: "processing", events: [] } }));
  await checkClaim(page, "Nordwind Energy");
  await expect(page.getByRole("heading", { name: "Checking Nordwind Energy" })).toBeVisible();
  // The first step begins once the server has taken the check.
  await expect(page.getByRole("listitem").filter({ hasText: "Read your text" })).toContainText("now");

  let started = 0;
  page.on("request", request => { if (request.method() === "POST") started += 1; });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Checking Nordwind Energy" })).toBeVisible();
  expect(started).toBe(0);

  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Stopped waiting. The server may still finish this check.")).toBeVisible();
  await expect(page.getByLabel("Which company said this?")).toHaveValue("Nordwind Energy");
  await expect(page.getByLabel("What did they say?")).toHaveValue(/Nordwind Energy will reach net zero/);
});

test("a check goes on while its visitor reads something else, and its report is saved", async ({ page }) => {
  let isHeld = true;
  await page.route("**/api/report/**", route =>
    (isHeld ? route.fulfill({ json: { status: "processing", events: [] } }) : route.continue()));
  await checkClaim(page, "Nordwind Energy");
  await expect(page.getByRole("heading", { name: "Checking Nordwind Energy" })).toBeVisible();

  await page.getByRole("link", { name: "GreenCheck", exact: true }).click();
  await expect(runLine(page)).toContainText("Checking Nordwind Energy.");

  // A second check would take the place of the first, so it has to wait.
  await page.getByLabel("Company name").fill("Baltic Paper Group");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText("One check at a time. Nordwind Energy is still being checked.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Checking Nordwind Energy" })).toBeVisible();

  await goTo(page, "Reports");
  await expect(page.getByRole("link", { name: "Nordwind Energy" })).toHaveCount(0);
  isHeld = false;
  await expect(page.getByText("The report on Nordwind Energy is ready.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Nordwind Energy" }).first()).toBeVisible();
  await expect(runLine(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Open it" }).click();
  await expectReport(page, { company: "Nordwind Energy", ...MOCK });
  await expect(page.getByRole("link", { name: "Back to reports" })).toBeVisible();
});

test("a check that fails while its visitor is elsewhere says so there, and why when asked", async ({ page }) => {
  let answer = { status: "processing", events: [] };
  await page.route("**/api/report/**", route => route.fulfill({ json: answer }));
  await checkClaim(page, "Nordwind Energy");
  await expect(page.getByRole("heading", { name: "Checking Nordwind Energy" })).toBeVisible();

  await goTo(page, "Compare");
  await expect(runLine(page)).toContainText("Checking Nordwind Energy.");
  answer = { status: "failed", fail_reason: "analysis_failed" };
  await expect(runLine(page)).toContainText("Nordwind Energy was not scored.");
  await runLine(page).getByRole("link", { name: "See why" }).click();
  await expect(page.getByRole("heading", { name: "The check failed" })).toBeVisible();

  // It has been seen, so it is no longer mentioned.
  await goTo(page, "Compare");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(runLine(page)).toHaveCount(0);
});
