// Settings of the public site. A shared link has to open after a reload, and
// files and the server must not be answered with the page.
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const file = path => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const vercel = JSON.parse(readFileSync(file("vercel.json"), "utf8"));
const html = readFileSync(file("index.html"), "utf8");

describe("vercel.json", () => {
  const [fallback] = vercel.rewrites;
  const answersWithThePage = path => new RegExp(`^${fallback.source}$`).test(path);

  it("answers every address of the site with the page", () => {
    expect(vercel.rewrites).toHaveLength(1);
    expect(fallback.destination).toBe("/index.html");
    ["/", "/reports", "/reports/bp", "/compare", "/how-it-works", "/check", "/no-such-page"]
      .forEach(path => expect(answersWithThePage(path)).toBe(true));
  });

  it("leaves files and the server alone", () => {
    ["/assets/index-abc.js", "/fonts/Newsreader.woff2", "/api/history"]
      .forEach(path => expect(answersWithThePage(path)).toBe(false));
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
    const [, green] = readFileSync(file("src/styles/tokens.css"), "utf8").match(/--accent: (#\w+);/);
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
});
