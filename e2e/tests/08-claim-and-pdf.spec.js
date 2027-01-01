// 08: A pasted claim and a PDF are checked as they are.
import { test, expect } from "@playwright/test";
import { MOCK, checkClaim, claimOf, expectReport, main, smallPdf, watchServer } from "./helpers.js";

test("a pasted claim is sent word for word and shown in the report", async ({ page }) => {
  const sent = page.waitForRequest("**/api/analyze");
  await checkClaim(page, "Nordwind Energy");
  expect((await sent).postDataJSON()).toMatchObject({
    company_name: "Nordwind Energy", manual_content: claimOf("Nordwind Energy"),
  });

  await expectReport(page, { company: "Nordwind Energy", ...MOCK });
  await expect(main(page).getByText(claimOf("Nordwind Energy"), { exact: false })).toBeVisible();
});

/** A browser from 2023. The PDF reader works in the page and in a worker, so both lose the function. */
async function useOlderBrowser(page) {
  const without = "delete Promise.try;";
  await page.addInitScript(without);
  await page.route(/pdf\.worker/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${without}\n${await response.text()}` });
  });
}

test("a PDF is read first, and checked only after the visitor confirms the name", async ({ page }) => {
  await useOlderBrowser(page);
  const calls = watchServer(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Upload a PDF" }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "Baltic-Paper-Group.pdf",
    mimeType: "application/pdf",
    buffer: smallPdf([
      "Baltic Paper Group, sustainability report 2025.",
      "Net zero by 2045. Our Scope 1 emissions fell by 9% against 2020.",
      "62% of our fibre is recycled, and all sites use renewable electricity.",
    ]),
  });

  // The file name is a suggestion. The visitor corrects it.
  const name = page.getByLabel("Company name");
  await expect(name).toHaveValue("Baltic Paper Group");
  await expect(page.getByText("Baltic-Paper-Group.pdf")).toBeVisible();
  await expect(page.getByText("Net zero by 2045.", { exact: false })).toBeVisible();
  expect(calls.filter(call => call.startsWith("POST"))).toEqual([]);

  await name.fill("Baltic Paper AG");
  const sent = page.waitForRequest("**/api/analyze");
  await page.getByRole("button", { name: "Check this report" }).click();
  const { company_name: company, manual_content: text } = (await sent).postDataJSON();
  expect(company).toBe("Baltic Paper AG");
  expect(text).toContain("62% of our fibre is recycled");
  expect(text).not.toContain("%PDF");
  await expectReport(page, { company: "Baltic Paper AG", ...MOCK });
});

test("a PDF can also be dropped on the button", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Upload a PDF" }).click();
  const files = await page.evaluateHandle(data => {
    const bytes = Uint8Array.from(atob(data), letter => letter.charCodeAt(0));
    const carried = new DataTransfer();
    carried.items.add(new File([bytes], "Nordwind-Energy.pdf", { type: "application/pdf" }));
    return carried;
  }, smallPdf(["Nordwind Energy runs on 80% renewable electricity."]).toString("base64"));
  await page.getByRole("button", { name: /^Choose a PDF/ }).dispatchEvent("drop", { dataTransfer: files });
  await expect(page.getByLabel("Company name")).toHaveValue("Nordwind Energy");
  await expect(page.getByText("80% renewable electricity", { exact: false })).toBeVisible();
});
