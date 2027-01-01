// 17: The site without a server, as it is built when nobody switches live
// checks on. It has the search field and the five samples, must not offer what
// only a server can do, and must never call one.
import { test, expect } from "@playwright/test";
import { lookUp, watchServer } from "./helpers.js";

test.use({ baseURL: "http://127.0.0.1:5174" }); // the same site with VITE_LIVE_CHECKS=false

test("nothing asks the server, and no page offers what only a server can do", async ({ page }) => {
  const calls = watchServer(page);

  for (const address of ["/", "/?with=claim", "/?with=pdf", "/check", "/check?with=claim", "/check?with=pdf"]) {
    await page.goto(address);
    await expect(page.getByRole("textbox"), address).toHaveCount(1);
    await expect(page.locator('input[type="file"]'), address).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Paste a text|Upload a PDF/ }), address).toHaveCount(0);
    await lookUp(page, "Example Energy");
    await expect(page.getByText("We have no report on Example Energy.", { exact: false }), address).toBeVisible();
    await expect(page.getByRole("link", { name: "How to check any company yourself" }), address)
      .toHaveAttribute("href", /^https:\/\/github\.com\/.*#setup$/);
  }

  await page.goto("/reports");
  await expect(page.getByRole("heading", { name: "Five examples" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Saved in this browser" })).toHaveCount(0);

  await page.goto("/reports/12345678");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("There is no report at this address.");
  await page.goto("/compare?a=bp&b=12345678");
  await expect(page.getByText("There is no report at this address.")).toBeVisible();
  expect(calls).toEqual([]);
});
