// A check that fails says so in plain words, offers a step that can work, and
// never leaves room to think the company did something wrong.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { RunFailed } from "../components/check/RunFailed.jsx";
import { explainFailure } from "../lib/failures.js";

const REASONS = [
  "scraping_not_found", "search_failed", "scraping_blocked", "scraping_failed",
  "content_not_relevant", "analysis_failed", "not_found_on_server", "unreachable", "offline", "limit_reached",
];

describe("a page that we can't read", () => {
  const draw = (reason, data) => renderToStaticMarkup(
    <RunFailed run={{ company: "A", input: { type: "company" }, events: [{ name: reason, data }], end: { reason } }} can={{}} />);

  it("is named, so that a visitor can open it and paste its text", () => {
    const html = draw("scraping_blocked", { pages: ["https://www.example.com/planet", "https://www.example.com/goals"] });
    expect(html).toContain('<a href="https://www.example.com/planet" target="_blank" rel="noopener noreferrer">example.com<');
    expect(html).toContain("copy the text about the environment, and paste it here.");
  });

  it("is not promised when there is none to open", () => {
    [
      ["scraping_not_found", { pages: [] }],
      ["scraping_blocked", { pages: ["javascript:alert(1)"] }],
      ["scraping_blocked", undefined],
      ["content_not_relevant", { signals: 1 }],
    ].forEach(([reason, data]) => expect(draw(reason, data)).not.toContain("You can still get a score"));
  });
});

describe("explainFailure", () => {
  it.each(REASONS)("explains %s without technical words", reason => {
    const failure = explainFailure(reason, "Example Energy");
    expect(failure.title).toBeTruthy();
    expect(failure.text).toMatch(/[.]$/);
    expect(`${failure.title} ${failure.text}`).not.toMatch(/_|scrap|undefined|null|error/i);
    expect(["paste", "edit", "again", "later"]).toContain(failure.next);
    expect(failure.details).toBeNull();
  });

  it("tells a page that isn't there from a page that can't be read", () => {
    expect(explainFailure("scraping_not_found", "A").title).not.toBe(explainFailure("scraping_blocked", "A").title);
  });

  it("tells a search that found nothing from a search that never ran", () => {
    expect(explainFailure("scraping_not_found", "A").text).toContain("found no sustainability page");
    expect(explainFailure("search_failed", "A").text).toContain("don’t know");
    expect(explainFailure("search_failed", "A").alsoAgain).toBe(true);
  });

  it("asks for a longer text when the text was the visitor's own", () => {
    expect(explainFailure("content_not_relevant", "A", "company").next).toBe("paste");
    ["claim", "pdf"].forEach(type => {
      expect(explainFailure("content_not_relevant", "A", type).next).toBe("edit");
    });
  });

  it("puts an unknown reason under technical details, not into the message", () => {
    const failure = explainFailure("KeyError: 'score'", "Example Energy");
    expect(failure.text).toContain("Example Energy was not scored");
    expect(failure.text).not.toContain("KeyError");
    expect(failure.details).toBe("KeyError: 'score'");
    expect(explainFailure("constructor", "A").details).toBe("constructor");
    expect(explainFailure(null, "").text).toContain("This company was not scored");
  });

  it("knows every reason the server can send", () => {
    const code = ["scraper.py", "main.py"].map(file => readFileSync(
      fileURLToPath(new URL(`../../../analysis/${file}`, import.meta.url)), "utf8")).join("\n");
    const sent = new Set([...code.matchAll(/"((?:scraping|search|content|analysis)_[a-z_]+)"/g)].map(match => match[1]));
    const known = [...sent].filter(reason => /_(failed|blocked|not_found|not_relevant)$/.test(reason));
    expect(known).toContain("scraping_blocked");
    known.forEach(reason => expect(REASONS).toContain(reason));
  });
});
