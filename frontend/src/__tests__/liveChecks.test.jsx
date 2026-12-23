// What a live check shows while it runs and afterwards: only what the server
// reported, with the numbers and model names the server really uses.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { workLog } from "../components/check/steps.js";
import { NAME_LIMIT, PAGE_LIMIT, TEXT_LIMIT, opening, tidyName } from "../lib/limits.js";
import { modelName } from "../lib/models.js";
import { sumNote } from "../lib/parts.js";
import { companyFromFileName, firstLines } from "../lib/pdfText.js";
import { citationOf, liveReport } from "../lib/report.js";

const server = file =>
  readFileSync(fileURLToPath(new URL(`../../../analysis/${file}`, import.meta.url)), "utf-8");

const event = (name, data) => ({ span: "any", type: "success", name, data });
const runOf = (type, ...events) => ({ id: "j1", input: { type }, events });
const states = run => workLog(run).map(step => step.state);
const found = run => workLog(run).map(step => step.found);

describe("the work log", () => {
  it("has begun nothing before the server has taken the check", () => {
    expect(states({ ...runOf("company"), id: null })).toEqual(Array(5).fill("waiting"));
    expect(states(runOf("company"))).toEqual(["now", "waiting", "waiting", "waiting", "waiting"]);
  });

  it("ticks what the server reported, and is at the step after that", () => {
    const run = runOf("company", event("page_found", { chars: 8000 }), event("relevance_checked", { signals: 14 }));
    expect(states(run)).toEqual(["done", "done", "done", "now", "waiting"]);
    expect(found(run)).toEqual([null, "8,000 characters read", "14 words about the environment found", null, null]);
    expect(states(runOf("company", null))).toEqual(states(runOf("company")));
  });

  it("names the websites that were found, when the server says which", () => {
    const first = pages => found(runOf("company", event("page_found", { chars: 900, pages })))[0];
    expect(first(["https://www.ikea.com/global/en/", "https://www.ikea.com/sg/en/"])).toBe("ikea.com");
    expect(first(["https://global.toyota/en/", "https://www.toyota.com/usa/"])).toBe("global.toyota and toyota.com");
    [undefined, null, [], ["", "http://", "javascript:alert(1)"]].forEach(pages => expect(first(pages)).toBeNull());
  });

  it("starts with the text for a claim and a PDF", () => {
    expect(workLog(runOf("claim"))[0].name).toBe("Read your text");
    expect(workLog(runOf("pdf"))[0].name).toBe("Read your file");
  });

  it("says one, none, or nothing at all when the number is missing", () => {
    const news = data => found(runOf("claim", event("sources_found", data)))[2];
    expect(news({ sources: 1 })).toBe("1 article found");
    expect(news({ sources: 0 })).toBe("No articles found");
    expect(news(undefined)).toBeNull();
  });

  it("says how much of a long claim was read", () => {
    const run = runOf("claim", event("manual_content", { chars: 25000 }));
    expect(found({ ...run, input: { type: "claim", length: 25000 } })[0]).toBe("The first 20,000 of 25,000 characters read");
  });
});

describe("what the site and the server must agree on", () => {
  it("cuts a page and a text at the same length", () => {
    const [, limit] = server("sanitize.py").match(/MAX_CONTENT_CHARS = ([\d_]+)/);
    expect(TEXT_LIMIT).toBe(Number(limit.replace("_", "")));
    const [, cut] = server("scraper.py").match(/TEXT_MAX_CHARS = (\d+)/);
    expect(PAGE_LIMIT).toBe(Number(cut));
  });

  it("sends no company name that the server would refuse", () => {
    const most = Number(/_NAME_MAX_CHARS = (\d+)/.exec(server("../backend/routes/analyze.py"))[1]);
    expect(NAME_LIMIT).toBeLessThanOrEqual(most);
    expect(tidyName(`  Example \n Energy ${"x".repeat(300)}`)).toHaveLength(NAME_LIMIT);
    expect(tidyName(" Example \n Energy ")).toBe("Example Energy");
  });

  it("names the model that an old report only knows by its place in the chain", () => {
    expect(modelName("backup-1")).toBe("gemini-2.5-flash");
  });

  it("shows any other name as it came, and no name when there is none", () => {
    expect(modelName("gemini-3.8-flash")).toBe("gemini-3.8-flash");
    expect(modelName("mock")).toBe("mock");
    expect(modelName(undefined)).toBeNull();
  });
});

describe("a chosen PDF", () => {
  it("suggests the company in the file name, or nothing", () => {
    expect(companyFromFileName("example-energy-report.pdf")).toBe("Example Energy");
    expect(companyFromFileName("ExampleEnergy_Annual_Report_2025_EN.PDF")).toBe("ExampleEnergy");
    expect(companyFromFileName("sustainability report 2025 (final).pdf")).toBe("");
  });

  it("shows the first lines with words, and joins a sentence that was broken", () => {
    expect(firstLines("12\n\nExample Energy\nWe cut our\nemissions by 12%.")).toBe("Example Energy\nWe cut our emissions by 12%.");
  });

  it("cuts a long text after a whole word", () => {
    expect(opening("Net zero by 2045", 14)).toBe("Net zero by …");
    expect(opening("Net zero", 14)).toBe("Net zero");
  });
});

describe("a live report with gaps", () => {
  const scores = {
    specificity: 12, data_consistency: 10, third_party_certification: 14,
    negative_news: 6, greenwashing_language: 10,
  };
  const answer = { id: "j1", company_name: "Example Energy", score: 52, dimension_scores: scores };

  it("doesn't claim a sum when a part has no score", () => {
    const report = liveReport({ ...answer, dimension_scores: { ...scores, negative_news: undefined } });
    expect(report).toMatchObject({ score: 52, addsUp: false });
    expect(sumNote(report)).toBe("Bad news has no score. The other parts add up to 46.");
  });

  it("doesn't believe the zeros the old site stored for missing parts", () => {
    const zeros = Object.fromEntries(Object.keys(scores).map(part => [part, 0]));
    const old = { ...answer, dimension_scores: undefined };
    const partsOf = report => report.parts.map(part => part.score);
    expect(partsOf(liveReport({ ...old, dimensionScores: zeros }))).toEqual(Array(5).fill(null));
    expect(partsOf(liveReport({ ...old, score: 0, dimensionScores: zeros }))).toEqual(Array(5).fill(0));
  });

  it("says provisional in the citation too, because that is what people pass on", () => {
    expect(citationOf(liveReport(answer))).toContain("medium risk of greenwashing. Provisional, no outside sources found.");
  });

  it("names no time that was not stored, and no model as the scorer without a score", () => {
    const stored = { ...answer, analyzedAt: "2026-05-01", model_used: "backup-1" };
    expect(liveReport(stored).label).toBe("Live check, 1 May 2026. An AI gave the points (gemini-2.5-flash).");
    expect(liveReport({ ...stored, score: null, dimension_scores: {} }).label).toBe("Live check, 1 May 2026.");
  });
});
