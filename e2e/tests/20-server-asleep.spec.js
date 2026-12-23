// 20: The public site and its server. They have different addresses, and the
// server sleeps when nobody uses it. So the site wakes it early, waits, and says
// why.
import { test, expect } from "@playwright/test";
import { BACKEND, MOCK, checkClaim, expectReport } from "./helpers.js";

test.use({ baseURL: "http://127.0.0.1:5175" }); // the site with VITE_SERVER_URL

const COMPANY = "Fjordlight Power";
const heading = page => page.getByRole("heading", { level: 1 });

/** Nobody answers until the function that comes back is called. The page's clock can be moved on. */
async function sleepingServer(page) {
  let isAwake = false;
  await page.route(`${BACKEND}/health`, route => (isAwake ? route.continue() : route.abort("connectionrefused")));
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
  await expect(heading(page)).toHaveText(`Checking ${COMPANY}`);
  wake();
  await expectReport(page, { company: COMPANY, ...MOCK });
});

test("the server stays away: the site says so, and Try again works once it is back", async ({ page }) => {
  const wake = await sleepingServer(page);
  await checkClaim(page, COMPANY);
  await expect(page.getByText("Waking the server.")).toBeVisible();
  await page.clock.runFor("01:40");
  await expect(heading(page)).toHaveText("We couldn’t reach the service");
  await expect(page.getByText(`${COMPANY} was not scored.`)).toBeVisible();
  wake();
  await page.getByRole("button", { name: "Try again" }).click();
  await expectReport(page, { company: COMPANY, ...MOCK });
});
