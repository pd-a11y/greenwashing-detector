// 09: While a check runs, the page shows what really happened, and nothing else.
import { test, expect } from "@playwright/test";
import { MOCK, checkClaim, expectReport, main } from "./helpers.js";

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
