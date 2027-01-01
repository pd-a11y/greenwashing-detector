// 20: The public site and its server. They have different addresses, and the
// server sleeps when nobody uses it. So the site wakes it early, waits, and says
// why. And when the server can't be asked at its own address, the site passes
// everything on to it.
import { test, expect } from "@playwright/test";
import { BACKEND, MOCK, checkClaim, expectReport, fillInClaim } from "./helpers.js";

test.use({ baseURL: "http://127.0.0.1:5175" }); // the site with VITE_SERVER_URL

const COMPANY = "Fjordlight Power";
const heading = page => page.getByRole("heading", { level: 1 });

/** Nobody answers until the function that comes back is called. The page's clock can be moved on. */
async function sleepingServer(page) {
  let isAwake = false;
  const isHealth = url => url.pathname === "/health"; // at the server's address, and at the site's
  await page.route(isHealth, route => (isAwake ? route.continue() : route.abort("connectionrefused")));
  await page.clock.install();
  return () => { isAwake = true; };
}

test("Home wakes the server before anyone has typed a name, and a text is checked there", async ({ page }) => {
  const woken = page.waitForResponse(`${BACKEND}/health`);
  await page.goto("/");
  expect((await woken).ok()).toBe(true);
  await checkClaim(page, COMPANY);
  await expectReport(page, { company: COMPANY, ...MOCK });
});

test("the server needs a minute to wake up: the site waits, and the report comes", async ({ page }) => {
  const wake = await sleepingServer(page);
  await checkClaim(page, COMPANY);
  await expect(page.getByText("Waking the server.")).toBeVisible();
  await page.clock.runFor("01:00");
  await expect(page.getByText("Still waking the server.")).toBeVisible();
  await expect(heading(page)).toHaveText(`Checking ${COMPANY}`);
  wake();
  await expectReport(page, { company: COMPANY, ...MOCK });
});

test("a phone stops the page for ten minutes: it goes on where it was, and the report comes", async ({ page }) => {
  const wake = await sleepingServer(page);
  await checkClaim(page, COMPANY);
  await expect(page.getByText("Waking the server.")).toBeVisible();
  await page.clock.fastForward("10:00"); // every timer that is due fires once, as after a pause
  await expect(page.getByText("Still waking the server.")).toBeVisible();
  wake();
  await expectReport(page, { company: COMPANY, ...MOCK });
});

test("without a connection the site says so at once, and Try again works once it is back", async ({ page, context }) => {
  await fillInClaim(page, COMPANY);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Check this text" }).click();
  await expect(heading(page)).toHaveText("You are offline");
  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expectReport(page, { company: COMPANY, ...MOCK });
});

test("the server stays away: the site says so, and Try again works once it is back", async ({ page }) => {
  const wake = await sleepingServer(page);
  await checkClaim(page, COMPANY);
  await expect(page.getByText("Waking the server.")).toBeVisible();
  await page.clock.runFor("03:10");
  await expect(heading(page)).toHaveText("We couldn’t reach the service");
  await expect(page.getByText("It may still be waking up, so please try again in a minute.")).toBeVisible();
  await expect(page.getByText(`${COMPANY} was not scored.`)).toBeVisible();
  wake();
  await page.getByRole("button", { name: "Try again" }).click();
  await expectReport(page, { company: COMPANY, ...MOCK });
});

test("a network blocks the server's address, and the page is reloaded in the middle: the report comes", async ({ page }) => {
  await page.route(`${BACKEND}/**`, route => route.abort("blockedbyclient"));
  const started = page.waitForResponse(answer => new URL(answer.url()).pathname === "/api/analyze");
  await checkClaim(page, COMPANY);
  expect((await started).ok()).toBe(true);
  await page.reload();
  await expectReport(page, { company: COMPANY, ...MOCK });
});

test.describe("at another address of the site, such as the one a deployment gets", () => {
  test.use({ baseURL: "http://other.localhost:5175" });

  test("the server lets nobody in, and a check works all the same", async ({ page }) => {
    const refused = page.waitForEvent("requestfailed", request => request.url() === `${BACKEND}/health`);
    await checkClaim(page, COMPANY);
    await refused;
    await expectReport(page, { company: COMPANY, ...MOCK });
  });
});
