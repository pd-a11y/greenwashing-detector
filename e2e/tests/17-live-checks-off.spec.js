// 17: The public site. New checks are switched off there, so it must not offer
// them, and must never call a server.
import { test, expect } from "@playwright/test";
import { watchServer } from "./helpers.js";

test.use({ baseURL: "http://127.0.0.1:5174" }); // the same site with VITE_LIVE_CHECKS=false

test("nothing asks the server, and every page says that new checks are off", async ({ page }) => {
  const calls = watchServer(page);
  const off = page.getByText("New checks are switched off on this site.", { exact: false });

  await page.goto("/");
  await expect(off).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Set it up" })).toHaveAttribute("href", /#setup$/);

  await page.goto("/check?with=claim");
  await expect(off).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);

  await page.goto("/reports");
  await expect(page.getByRole("heading", { name: "Sample reports" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Saved in this browser" })).toHaveCount(0);

  await page.goto("/reports/12345678");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("There is no report at this address.");
  await page.goto("/compare?a=bp&b=12345678");
  await expect(page.getByText("There is no report at this address.")).toBeVisible();
  expect(calls).toEqual([]);
});
