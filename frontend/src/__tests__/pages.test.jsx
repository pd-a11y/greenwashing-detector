// Draws every address of the site once, without a browser, and looks for the
// faults a reader would notice first: no heading or two, a missing value that
// was printed anyway, an empty link.
import { afterEach, describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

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

it("without live checks no page offers a field to start one", async () => {
  for (const address of ["/", "/check", "/check?with=claim", "/check?with=pdf"]) {
    const html = await draw(address, "false");
    expect(html, address).not.toMatch(/<(input|textarea|form)\b/);
    expect(html, address).toContain("New checks are switched off on this site.");
  }
});
