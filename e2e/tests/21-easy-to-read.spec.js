// 21: Everything can be read: white on the dark green of the first screen, dark
// on light, and on paper. Whoever uses the keyboard always sees where they are.
//
// The limits are those of WCAG 2.2, level AA: a contrast of 4.5 for words, and
// of 3 for big ones and for the line around what has the focus.
import { test, expect } from "@playwright/test";
import { lookUp } from "./helpers.js";

test.use({ baseURL: "http://127.0.0.1:5174" }); // the site without a server: VITE_LIVE_CHECKS=false

const GREEN = "rgb(31, 45, 36)";
const WHITE = "rgb(255, 255, 255)";
const BIG = 24;   // pixels
const header = page => page.getByRole("banner");

/** Every word on screen with its size, and the line around what has the focus: { what, colour, ground }. */
const drawn = page => page.evaluate(() => {
  const groundOf = element => {
    const { backgroundColor } = getComputedStyle(element);
    if (backgroundColor !== "rgba(0, 0, 0, 0)") return backgroundColor;
    return element.parentElement ? groundOf(element.parentElement) : "rgb(255, 255, 255)";
  };
  const word = (what, element) => {
    const { color, fill, fontSize } = getComputedStyle(element);
    return { what, colour: element instanceof SVGElement ? fill : color, size: parseFloat(fontSize), ground: groundOf(element) };
  };

  const words = [...document.querySelectorAll("input")].map(field => word(field.value, field));
  const texts = document.createTreeWalker(document.getElementById("root"), NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const { textContent, parentElement } = texts.currentNode;
    if (parentElement.checkVisibility()) words.push(word(textContent, parentElement));
  }

  const at = document.activeElement;
  const { outlineStyle, outlineColor, outlineOffset } = getComputedStyle(at);
  const { right, top, height } = at.getBoundingClientRect();
  const under = parseFloat(outlineOffset) < 0 ? at : document.elementFromPoint(right + 4, top + height / 2);
  return {
    words,
    line: { what: at.innerText || at.id, style: outlineStyle, colour: outlineColor, ground: groundOf(under ?? at.parentElement) },
  };
});

const light = colour => {
  const [red, green, blue] = colour.match(/\d+/g).map(Number).map(value => value / 255)
    .map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/** From 1, the same colour, to 21, black on white. */
const contrast = ({ colour, ground }) => {
  const [dark, bright] = [light(colour), light(ground)].sort((a, b) => a - b);
  return (bright + 0.05) / (dark + 0.05);
};

async function expectReadable(page) {
  const { words } = await drawn(page);
  expect(words.length).toBeGreaterThan(20);
  expect(words.filter(word => contrast(word) < (word.size >= BIG ? 3 : 4.5))).toEqual([]);
}

test("The first screen is dark green. I can read all of it, also what I type and what it answers", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const first = page.locator(".first-screen");
  await expect(header(page)).toHaveCSS("background-color", GREEN);
  await expect(first).toHaveCSS("background-color", GREEN);
  expect(await first.evaluate(element => element.getBoundingClientRect().bottom)).toBe(900);
  await expectReadable(page);

  await lookUp(page, "IKEA");
  await expect(page.getByRole("alert")).toContainText("We have no report on IKEA.");
  await expectReadable(page);
  await lookUp(page, "");
  await expect(page.getByRole("alert")).toHaveText("Enter a company name.");
  await expectReadable(page);

  // Paper leaves the green out, so the words have to be dark there.
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("color", "rgb(15, 26, 20)");
  await expect(first).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expectReadable(page);
});

test("On a tablet one of the five samples needs an extra line, and all are still equally high", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/");
  const tiles = page.locator("#samples").getByRole("link");
  await expect(tiles).toHaveCount(5);
  const heights = await tiles.evaluateAll(all => all.map(tile => tile.getBoundingClientRect().height));
  expect(new Set(heights).size).toBe(1);
});

test("Only Home is green. The other pages are light, and so is the bar of a phone's browser", async ({ page }) => {
  const bar = page.locator('meta[name="theme-color"]');
  await page.goto("/");
  await expect(bar).toHaveAttribute("content", "#1f2d24");
  for (const name of ["Reports", "Compare", "How it works"]) {
    await header(page).getByRole("link", { name }).click();
    await expect(header(page)).toHaveCSS("background-color", WHITE);
    await expect(bar).toHaveAttribute("content", "#ffffff");
    await expectReadable(page);
  }
  await page.goto("/reports/tesla");
  await expect(bar).toHaveAttribute("content", "#ffffff");
  await expectReadable(page);
  await header(page).getByRole("link", { name: "Greenwashing Detector" }).click();
  await expect(header(page)).toHaveCSS("background-color", GREEN);
  await expect(bar).toHaveAttribute("content", "#1f2d24");
});

test("I use the keyboard, and see at every stop where I am", async ({ page }) => {
  await page.goto("/");
  const last = page.locator("#samples").getByRole("link", { name: "Tesla" });
  const stops = [];
  while (stops.length < 30 && !(await last.evaluate(element => element === document.activeElement))) {
    await page.keyboard.press("Tab");
    stops.push((await drawn(page)).line);
  }
  await expect(last).toBeFocused();
  expect(stops.length).toBeGreaterThan(10);
  expect(stops.filter(line => line.style !== "solid" || contrast(line) < 3)).toEqual([]);
});
