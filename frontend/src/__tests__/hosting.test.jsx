// Settings of the public site. A shared link has to open after a reload, and
// files and the server must not be answered with the page.
import { describe, it, expect } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const file = path => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const vercel = JSON.parse(readFileSync(file("vercel.json"), "utf8"));
const html = readFileSync(file("index.html"), "utf8");
const tokens = readFileSync(file("src/styles/tokens.css"), "utf8");

describe("vercel.json", () => {
  /** Where an address leads. As on Vercel, the first rule that fits decides. */
  const leadsTo = path => {
    for (const { source, destination } of vercel.rewrites) {
      const match = path.match(new RegExp(`^${source.replace(":path*", "(.*)")}$`));
      if (match) return destination.replace(":path*", match[1]);
    }
    return null;
  };

  it("answers every address of the site with the page", () => {
    ["/", "/reports", "/reports/bp", "/compare", "/how-it-works", "/check", "/no-such-page"]
      .forEach(path => expect(leadsTo(path)).toBe("/index.html"));
  });

  it("leaves files alone", () => {
    ["/assets/index-abc.js", "/fonts/Newsreader.woff2"].forEach(path => expect(leadsTo(path)).toBe(null));
  });

  it("passes on what is meant for the server, for everyone who can't ask it at its own address", () => {
    const server = new URL(leadsTo("/health")).origin;
    expect(server).toMatch(/^https:\/\//);
    ["/health", "/api/analyze", "/api/report/1a2b3c4d"].forEach(path => expect(leadsTo(path)).toBe(server + path));
  });

  it("keeps the security headers", () => {
    expect(vercel.headers[0].headers.map(header => header.key))
      .toEqual(["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy"]);
  });
});

describe("index.html", () => {
  it("points only to pictures and fonts that exist", () => {
    const local = [...html.matchAll(/(?:href|content)="(?:https:\/\/greenwashing-detector\.vercel\.app)?(\/[^"]+\.\w+)"/g)]
      .map(match => match[1]);
    expect(local).toEqual(expect.arrayContaining(["/og.png", "/favicon.svg", "/favicon.ico", "/apple-touch-icon.png"]));
    local.forEach(path => expect(existsSync(file(`public${path}`)), path).toBe(true));
  });

  it("has the mark of the header as its icon, on the same green", () => {
    const icon = readFileSync(file("public/favicon.svg"), "utf8");
    const [, green] = tokens.match(/--accent: (#\w+);/);
    const [, drawing] = readFileSync(file("src/components/Shell.jsx"), "utf8").match(/<path d="([^"]+)"/);
    expect(icon).toContain(`fill="${green}"`);
    expect(icon).toContain(`d="${drawing}"`);
  });

  it("has a title, a description and a picture for shared links", () => {
    expect(html).toMatch(/<title>[^<]{10,}<\/title>/);
    expect(html).toMatch(/<meta\s+name="description"\s+content="[^"]{50,}"/);
    expect(html).toContain('property="og:image"');
    expect(html).toContain('lang="en"');
  });

  it("loads nothing from another site, which would learn who reads this one", () => {
    const loaded = [...html.matchAll(/<(?:link|script)\s[^>]*(?:href|src)="([^"]+)"/g)].map(match => match[1]);
    expect(loaded.length).toBeGreaterThan(0);
    loaded.forEach(address => expect(address).toMatch(/^\/[^/]/));
  });
});

describe("the fonts", () => {
  const rules = readFileSync(file("src/styles/fonts.css"), "utf8").match(/@font-face \{[^}]+\}/g);
  const files = rules.map(rule => rule.match(/url\("\/fonts\/([^"]+)"\)/)[1]);
  const families = [...new Set(rules.map(rule => rule.match(/font-family: "([^"]+)"/)[1]))];

  it("are the three that the styles ask for first", () => {
    const first = ["serif", "sans", "mono"].map(kind => tokens.match(new RegExp(`--${kind}: "([^"]+)"`))[1]);
    expect(families).toEqual(first);
  });

  it("are all in the project, and no other file is", () => {
    expect(readdirSync(file("public/fonts")).sort()).toEqual([...files, "OFL.txt"].sort());
  });

  it("come with their authors and their licence", () => {
    const licence = readFileSync(file("public/fonts/OFL.txt"), "utf8");
    families.forEach(family => expect(licence).toContain(`The ${family} Project Authors`));
    expect(licence).toContain("SIL OPEN FONT LICENSE Version 1.1");
  });

  it("stay in the browser for a year, so each name says which release it is", () => {
    const { headers } = vercel.headers.find(({ source }) => source === "/fonts/(.*)");
    expect(headers).toEqual([{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }]);
    files.forEach(name => expect(name).toMatch(/-v\d+-latin(-ext)?\.woff2$/));
  });
});
