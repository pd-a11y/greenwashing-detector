// Draws every address of the site once, without a browser, and looks for the
// faults a reader would notice first: no heading or two, a missing value that
// was printed anyway, an empty link.
import { afterEach, describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SAMPLES } from "../lib/samples.js";

/** What a reader sees: the drawn page without the paper version, which comes after it. */
const onScreen = html => html.slice(0, html.indexOf('<article class="print-report"'));

/** The page at an address, drawn once. Effects don't run, so nothing calls a server. */
async function draw(address, liveChecks = "true") {
  const { pathname, search, hash } = new URL(address, "http://localhost");
  vi.resetModules();
  vi.stubEnv("VITE_LIVE_CHECKS", liveChecks);
  vi.stubGlobal("window", {
    location: { pathname, search, hash },
    history: { state: { key: "test" }, replaceState() {}, pushState() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {}, removeEventListener() {}, scrollTo() {},
  });
  const { default: App } = await import("../App.jsx");
  return renderToStaticMarkup(<App />);
}

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const PAGES = [
  "/", "/reports", "/reports?pick=bp,patagonia", "/compare", "/compare?a=bp&b=patagonia", "/compare?a=bp",
  "/how-it-works", "/check", "/check?with=claim", "/check?with=pdf", "/no-such-page",
  ...["patagonia", "tesla", "hm", "bp", "shell", "no-such-report"].map(id => `/reports/${id}`),
];

describe.each(["true", "false"])("with live checks %s", liveChecks => {
  it.each(PAGES)("%s is complete", async address => {
    const html = await draw(address, liveChecks);
    const text = html.replace(/<[^>]*>/g, " ");
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(text).not.toMatch(/\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b/);
    expect(html).not.toMatch(/href=""|href="#"|href="undefined/);
    expect(html).not.toMatch(/<a(?=[ >])(?![^>]* href=)/);
    expect(html).not.toMatch(/style="[^"]*(NaN|undefined)/);
    // Quotes and apostrophes are the typographic ones everywhere.
    expect(text).not.toMatch(/&#x27;|&quot;/);
  });
});

it("Compare opens the pair compared last and lists the others", async () => {
  const stored = { "gwd.comparisons": JSON.stringify([["shell", "tesla"], ["hm", "bp"], ["bp", "deleted"]]) };
  vi.stubGlobal("localStorage", { getItem: key => stored[key] ?? null, setItem() {} });
  const html = await draw("/compare");
  expect(html).toMatch(/<h1[^>]*>Shell and Tesla<\/h1>/);
  expect(html).toContain('<a href="/compare?a=hm&amp;b=bp">H&amp;M and BP</a>');
  expect(html).not.toContain("deleted");
});

it("every page is drawn when the browser forbids storage", async () => {
  const forbidden = { configurable: true, get() { throw new Error("Access is denied for this document."); } };
  const before = ["localStorage", "sessionStorage"].map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  before.forEach(([name]) => Object.defineProperty(globalThis, name, forbidden));
  try {
    for (const address of PAGES) expect(await draw(address), address).toMatch(/<h1[ >]/);
  } finally {
    before.forEach(([name, was]) => (was ? Object.defineProperty(globalThis, name, was) : delete globalThis[name]));
  }
});

it("Home starts with the search field, and the five samples follow, with and without live checks", async () => {
  for (const liveChecks of ["true", "false"]) {
    const html = await draw("/", liveChecks);
    const [field, samples, quote] = ['<input id="company"', '<ul class="strip"', "<blockquote>"].map(part => html.indexOf(part));
    expect(field).toBeGreaterThan(0);
    expect(samples).toBeGreaterThan(field);
    expect(quote).toBeGreaterThan(samples);
    expect(html.match(/<a href="\/reports\/\w+" class="(mint|yellow|coral)">/g)).toHaveLength(5);
  }
});

// Each hard word, and the name it is explained under.
const HARD = [
  [/net[- ]zero/i, "Net zero"], [/emissions?\b/i, "Emissions"], [/(climate|carbon)[- ]neutral/i, "Climate neutral"],
  [/1\.5\s?°/, "1.5°C"], [/fiscal/i, "A fiscal year"], [/scope 1/i, "Scope 1"], [/scope 2/i, "Scope 2"], [/scope 3/i, "Scope 3"],
];

it.each(SAMPLES)("no hard word stands in the report on $company or its sources without an explanation", async report => {
  const found = async address => {
    const html = onScreen(await draw(address));
    const notes = [...html.matchAll(/<p class="word-note"><b>(.*?)<\/b>.*?<\/p>/g)];
    const text = notes.reduce((rest, [note]) => rest.replace(note, " "), html).replace(/<[^>]*>/g, " ");
    return { words: HARD.filter(([find]) => find.test(text)).map(([, word]) => word), explained: notes.map(([, word]) => word) };
  };
  const whole = await found(report.path);
  expect(whole.explained).toEqual(expect.arrayContaining(whole.words));
  // A source opens beside the report, so what the report explains needs no second note.
  for (const { n, title, says } of report.sources.filter(({ title, says }) => HARD.some(([find, word]) => find.test(`${title} ${says}`) && !whole.explained.includes(word)))) {
    const { words, explained } = await found(`${report.path}#source-${n}`);
    expect(explained, `source ${n}: ${title}. ${says}`).toEqual(expect.arrayContaining(words));
  }
});

it("the scale has both ends wherever it is explained", async () => {
  expect((await draw("/how-it-works")).replace(/<[^>]*>/g, "")).toMatch(/0 to 30 Low risk31 to 60 Medium risk61 to 100 High risk/);
  expect(onScreen(await draw("/reports/bp")).replace(/<[^>]*>/g, "")).toContain("0 is best, 100 is worst.");
});

it("without live checks no page asks for a text or a file, since nothing could read it", async () => {
  for (const address of ["/", "/check", "/check?with=claim", "/check?with=pdf"]) {
    const html = await draw(address, "false");
    expect(html, address).toContain('<input id="company"');
    expect(html, address).not.toMatch(/<textarea|type="file"|with=(claim|pdf)/);
  }
});

it("a report starts with its details closed, and an address can open one of them", async () => {
  const closed = await draw("/reports/bp");
  expect(closed.match(/<button type="button" aria-expanded="false"/g).length).toBeGreaterThan(3);
  expect(closed).not.toContain('aria-expanded="true"');
  const open = await draw("/reports/bp#sources");
  expect(open.match(/aria-expanded="true"/g)).toHaveLength(1);
  expect(open).toMatch(/aria-expanded="true" aria-controls="sources-body"/);
});
