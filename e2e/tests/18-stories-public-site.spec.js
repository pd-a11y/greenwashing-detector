// 18: What people come to the site for, from the first page to the end.
//
// Each test is one story. It starts on Home and goes only where a person could
// go: it types, and it presses what can be seen. An address is entered by hand
// only to come back on another day. No server is there, and none is asked.
import { test, expect, devices } from "@playwright/test";
import { expectReport, lookUp, main, sample, show, showDetails, watchServer } from "./helpers.js";

test.use({ baseURL: "http://127.0.0.1:5174" }); // the site without a server: VITE_LIVE_CHECKS=false

const [bp, patagonia, shell, tesla] = ["BP", "Patagonia", "Shell", "Tesla"].map(sample);
const field = page => page.getByLabel("Company name");
const toTry = (page, company) => page.getByRole("list", { name: "Try:" }).getByRole("link", { name: company });
const tile = (page, company) => page.locator("#samples").getByRole("link", { name: company });
const heading = page => page.getByRole("heading", { level: 1 });
const menu = (page, name) => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name });
const says = (page, words) => expect(main(page).getByText(words, { exact: false }).first()).toBeVisible();

let calls;
test.beforeEach(({ page }) => { calls = watchServer(page); });
test.afterEach(() => expect(calls).toEqual([]));

test("I have never heard of BP. I type the name and see who it is, how big the risk is, and why", async ({ page }) => {
  await page.goto("/");
  await expect(field(page)).toBeInViewport();
  await field(page).fill("bp");
  await page.keyboard.press("Enter");

  await expectReport(page, bp);
  await says(page, "BP is a British oil and gas company.");
  await says(page, "0 is best, 100 is worst.");
  await says(page, "Greenwashing means looking greener than you are.");
  await says(page, "Net zero means that");

  // What BP said, and one short sentence on what was found. The rest waits.
  for (const [index, { claim, record }] of bp.findings.entries()) {
    const finding = page.locator(`#finding-${index + 1}`);
    await expect(finding).toContainText(claim.text);
    await expect(finding.getByText(record.short)).toBeVisible();
    await expect(finding.getByText(record.text)).toBeHidden();
  }
});

test("I don't know what to type. I pick a company, and then I look at another one", async ({ page }) => {
  await page.goto("/");
  for (const company of [bp, patagonia, shell, tesla]) {
    await expect(toTry(page, company.company)).toBeInViewport();
    await expect(tile(page, company.company)).toContainText(String(company.score));
  }
  await toTry(page, "Tesla").click();
  await expectReport(page, tesla);
  await says(page, "Tesla is a US company that makes electric cars.");

  await page.getByRole("link", { name: "Look up another company" }).click();
  await expect(field(page)).toHaveValue("");
  await lookUp(page, "Patagonia, Inc.");
  await expectReport(page, patagonia);
  await page.getByRole("link", { name: /^Back/ }).click();
  await expect(heading(page)).toHaveText("Greenwashing Detector");
});

test("My company is not there. The site says so, helps with a wrong letter, and leaves me a way on", async ({ page }) => {
  await page.goto("/");
  await lookUp(page, "IKEA");
  const answer = page.getByRole("alert");
  await expect(answer).toHaveText("We have no report on IKEA. This demo has five companies. Pick one below.");
  await expect(page).toHaveURL("/");
  await expect(toTry(page, "Patagonia")).toBeInViewport();

  // Typing takes the old answer away. A near miss is asked about, never opened by itself.
  await field(page).fill("Telsa");
  await expect(answer).toHaveCount(0);
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(answer).toContainText("Did you mean Tesla?");
  await expect(page).toHaveURL("/");
  await answer.getByRole("link", { name: "Tesla" }).click();
  await expectReport(page, tesla);
  await page.goBack();
  await expect(field(page)).toHaveValue("");
});

test("I don't believe it. I open the proof, and get back to where I was", async ({ page, context }) => {
  await page.goto("/");
  await tile(page, "Shell").click();
  await expectReport(page, shell);

  await showDetails(page, 2);
  await expect(page.locator("#finding-2").getByText(shell.findings[1].record.text)).toBeVisible();
  const source = page.locator("#finding-2 .srcs a").first();
  await source.click();
  const panel = page.getByRole("dialog");
  await expect(panel.getByText(shell.findings[1].claim.text, { exact: false }).first()).toBeVisible();

  // The original opens in a tab of its own, so the report stays.
  await context.route(/^https:/, route => route.fulfill({ contentType: "text/html", body: "<h1>The original</h1>" }));
  const opened = context.waitForEvent("page");
  await panel.getByRole("link", { name: "Open the original" }).click();
  const original = await opened;
  await expect(original.getByRole("heading", { name: "The original" })).toBeVisible();
  expect(original.url()).toMatch(/^https:\/\//);
  await original.close();

  await panel.getByRole("button", { name: "Close" }).click();
  await expect(source).toBeFocused();
  await expect(source).toBeInViewport();

  // The number can be followed too, down to the last source.
  await expect(page.getByRole("heading", { name: `How we got ${shell.score}` })).toBeVisible();
  const points = await page.locator("#adds-up .part .p-score b").allTextContents();
  expect(points.reduce((sum, value) => sum + Number(value), 0)).toBe(shell.score);
  await show(page, `All ${shell.evidence.length} sources`);
  await expect(page.locator("#sources li a:visible")).toHaveCount(shell.evidence.length);
});

test("I work in compliance. I find the rule behind a finding, its official text, and the whole list", async ({ page, context }) => {
  await page.goto("/");
  await menu(page, "Reports").click();
  await main(page).getByRole("link", { name: "Tesla" }).click();
  await expectReport(page, tesla);

  // The closed line already says that there is a rule. Opened, it names the rule and stays modest about it.
  const finding = page.locator("#finding-1");
  await finding.getByRole("button", { name: "Details, 2 sources and 2 rules of finding 1" }).click();
  await expect(finding.getByText("A rule on this")).toBeVisible();
  await expect(finding.getByText("We know of no rule that makes Tesla use it.")).toBeVisible();
  await expect(finding.getByText("We don’t judge whether they were broken. This is not legal advice.")).toBeVisible();

  // The official text opens in a tab of its own, so the report stays.
  await context.route(/^https:/, route => route.fulfill({ contentType: "text/html", body: "<h1>The law</h1>" }));
  const opened = context.waitForEvent("page");
  await finding.getByRole("link", { name: "IFRS S2, paragraph 14(a)" }).click();
  const law = await opened;
  await expect(law.getByRole("heading", { name: "The law" })).toBeVisible();
  expect(law.url()).toMatch(/^https:\/\/www\.ifrs\.org\//);
  await law.close();

  // The list has every finding, also those without a rule, and says who has to follow what.
  await show(page, "Laws and standards");
  const list = page.locator("#rules");
  await expect(list.getByText("We did not check whether Tesla broke any of them, and the score does not use them.", { exact: false })).toBeVisible();
  for (const [index, { rules }] of tesla.findings.entries()) {
    const row = list.locator(".row").nth(index);
    await expect(row.getByRole("link", { name: `Finding ${index + 1}` })).toBeVisible();
    await expect(row.locator(".rules a")).toHaveCount(rules.length);
    await expect(row.getByText("No rule that we know clearly fits.")).toHaveCount(rules.length ? 0 : 1);
  }
  await expect(list.locator(".row").last()).toContainText("Who has to follow them");

  // It leads to a finding, and Back leads to the list again. The page keeps where I came from.
  const jump = list.getByRole("link", { name: "Finding 1" });
  const back = page.getByRole("link", { name: "Back to reports" });
  await jump.click();
  await expect(finding).toBeInViewport();
  await expect(jump).not.toBeInViewport();
  await expect(back).toBeVisible();
  await page.goBack();
  await expect(jump).toBeInViewport();
  await expect(back).toBeVisible();
});

test("I want to know which of two is worse, and find the answer again tomorrow", async ({ page, context }) => {
  await page.clock.install();
  await page.goto("/");
  await tile(page, "BP").click();
  await page.getByRole("link", { name: "Compare with another company" }).click();
  await expect(heading(page)).toHaveText("BP and Patagonia");
  await says(page, `Patagonia has the lower risk: ${patagonia.score} against ${bp.score}.`);

  // A pair that is read for a while is kept. One that is only passed through is not.
  await page.clock.fastForward(10_000);
  await page.getByLabel("Second company").selectOption({ label: `Shell, ${shell.score}` });
  await expect(heading(page)).toHaveText("BP and Shell");
  await page.getByLabel("Second company").selectOption({ label: `Tesla, ${tesla.score}` });
  await expect(heading(page)).toHaveText("BP and Tesla");
  await says(page, `BP has the lower risk: ${bp.score} against ${tesla.score}.`);
  await says(page, "A longer bar is worse.");

  await main(page).getByRole("link", { name: /^Tesla\b.*High risk$/ }).click();
  await expectReport(page, tesla);
  await page.getByRole("link", { name: /^Back/ }).click();
  await expect(heading(page)).toHaveText("BP and Tesla");

  // The next day, in a new tab.
  await page.close();
  const tomorrow = await context.newPage();
  await tomorrow.goto("/");
  await menu(tomorrow, "Compare").click();
  await expect(heading(tomorrow)).toHaveText("BP and Tesla");
  await expect(tomorrow.getByRole("link", { name: "BP and Shell" })).toHaveCount(0);
  await tomorrow.getByRole("link", { name: "BP and Patagonia" }).click();
  await expect(heading(tomorrow)).toHaveText("BP and Patagonia");
});

test("I tick two boxes in the list to compare them", async ({ page }) => {
  await page.goto("/");
  await menu(page, "Reports").click();
  await says(page, "To compare two companies, tick two boxes.");
  await page.getByRole("checkbox", { name: "Pick H&M to compare" }).check();
  await page.getByRole("checkbox", { name: "Pick Shell to compare" }).check();
  await page.getByRole("button", { name: "Compare" }).click();
  await expect(heading(page)).toHaveText("H&M and Shell");
  await show(page, "What we found on both");
  await says(page, shell.findings[0].record.short);
});

test("I need it for my homework: on paper, and as a line to quote", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => { window.print = () => { window.printed = (window.printed || 0) + 1; }; });
  await page.goto("/");
  await lookUp(page, "BP");
  await page.getByRole("button", { name: "Save as PDF" }).click();
  expect(await page.evaluate(() => window.printed)).toBe(1);

  // Paper can't be opened further, so everything is on it.
  await page.emulateMedia({ media: "print" });
  const paper = page.locator(".print-report");
  await expect(paper).toBeVisible();
  await expect(main(page)).toBeHidden();
  for (const { record } of bp.findings) await expect(paper).toContainText(record.text);
  for (const { url } of bp.evidence) await expect(paper.locator(`a[href="${url}"]`)).toBeVisible();
  await expect(paper.getByRole("heading", { name: "Laws and standards" })).toBeVisible();
  await page.emulateMedia({ media: "screen" });

  await show(page, "How to quote this report");
  await page.getByRole("button", { name: "Copy this text" }).click();
  await expect(page.getByText("Text copied.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(`BP, ${bp.score} of 100`);
  await says(page, copied);
});

test("I ask who gives this number, and what it leaves out", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "More about how it works" }).click();
  await expect(heading(page)).toHaveText("How it works");
  await says(page, "An AI gives the points. It can be wrong");
  await expect(page.locator("#parts li")).toHaveCount(5);
  for (const title of ["How the points are given", "What it does not read", "Laws and standards"]) await show(page, title);
  await says(page, "Slogans only.");
  await says(page, "It does not search company registries");
  await show(page, "How the five examples were made");
  await page.getByRole("link", { name: "See the examples" }).click();
  await expect(heading(page)).toHaveText("Reports");
});

test("I use only the keyboard", async ({ page }) => {
  const tabTo = async target => {
    for (let presses = 0; presses < 40; presses += 1) {
      if (await target.evaluate(element => element === document.activeElement)) return;
      await page.keyboard.press("Tab");
    }
    await expect(target).toBeFocused();
  };
  await page.goto("/");
  await tabTo(field(page));
  await page.keyboard.type("Shell");
  await page.keyboard.press("Enter");
  await expectReport(page, shell);
  await expect(heading(page)).toBeFocused();

  await tabTo(page.getByRole("button", { name: /^Why \d+\? Unclear goals$/ }));
  await page.keyboard.press("Space");
  await expect(page.locator("#part-specificity .mine")).toBeVisible();

  await tabTo(page.getByRole("button", { name: /of finding 1$/ }));
  await page.keyboard.press("Enter");
  const source = page.locator("#finding-1 .srcs a").first();
  await tabTo(source);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog").getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(source).toBeFocused();
});

test.describe("on a phone", () => {
  const { defaultBrowserType, ...phone } = devices["Pixel 7"];
  test.use(phone);

  test("I do the same with my thumb: nothing is cut off, and the keyboard is out of the way", async ({ page }) => {
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    await page.goto("/");
    await expect(field(page)).toBeInViewport();
    await expect(toTry(page, "Patagonia")).toBeInViewport();
    await fits();

    // The answer takes the focus out of the field, so the phone puts its keyboard away.
    await lookUp(page, "IKEA");
    await says(page, "We have no report on IKEA.");
    await expect(field(page)).not.toBeFocused();
    await toTry(page, "Patagonia").tap();
    await expectReport(page, patagonia);
    await fits();

    await page.getByRole("button", { name: "Menu" }).tap();
    await page.locator(".actions").getByRole("link", { name: "Compare" }).tap();
    await expect(heading(page)).toHaveText("Patagonia and BP");
    await fits();
    for (const name of ["Reports", "How it works"]) {
      await menu(page, name).tap();
      await expect(heading(page)).toHaveText(name);
      await fits();
    }
  });
});
