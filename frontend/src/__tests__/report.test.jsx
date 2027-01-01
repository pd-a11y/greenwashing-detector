// What a live report shows, from what the server sent. The rule: show what is
// there, and nothing where nothing is there.
import { describe, it, expect } from "vitest";
import { citationOf, liveReport, matchNamedSources, sourceCitation } from "../lib/report.js";
import { PARTS } from "../lib/parts.js";

const SCORES = {
  specificity: 12, data_consistency: 10, third_party_certification: 14,
  negative_news: 6, greenwashing_language: 10,
};
const answer = {
  id: "job-1", company_name: "Example Energy", status: "completed",
  score: 52, risk_level: "Medium Risk", summary: "Clear dates, but no outside check.",
  dimension_scores: SCORES, analyzedAt: "2026-12-22T13:05:00Z",
  model_used: "gemini-2.5-flash", rubric_version: "3.3",
  flags: [{ type: "Lack of Certification", severity: "medium", description: "No certificate is named.", source: "Example Times" }],
  evidence: [{
    id: "E-01", kind: "News", title: "Example Energy misses its target", org: "Example Times",
    date: "2026-11-03", url: "https://example.com/news", quote: "The company missed its target.",
    reliability: 0.6, recency: 0.95, relevance: 0.8, weight: 0.74,
  }],
};
const partScores = report => report.parts.map(part => part.score);

describe("liveReport", () => {
  it("keeps what the server found", () => {
    const report = liveReport(answer);
    expect(report).toMatchObject({
      kind: "live", id: "job-1", path: "/reports/job-1", company: "Example Energy",
      score: 52, level: "medium", verdict: "Clear dates, but no outside check.",
      provisional: false, rubricVersion: "3.3", model: "gemini-2.5-flash",
    });
    expect(partScores(report)).toEqual(PARTS.map(part => SCORES[part.key]));
    expect(report.label).toContain("An AI gave the points (gemini-2.5-flash, scale v3.3).");
    expect(report.sources[0]).toMatchObject({ n: 1, href: "https://example.com/news", isExcerpt: true });
    expect(report.findings[0]).toMatchObject({
      type: "note", title: "No outside check", level: "medium", sources: [1], pages: [], named: [],
    });
  });

  it("is null for an error, so nobody mistakes it for a report", () => {
    expect(liveReport(null)).toBeNull();
    expect(liveReport({ error: "Job not found" })).toBeNull();
  });

  it("adds the five parts up instead of trusting a total that doesn't match", () => {
    expect(liveReport({ ...answer, score: 90, risk_level: "High Risk" })).toMatchObject({ score: 52, level: "medium" });
  });

  it("never turns a missing or impossible part into 0", () => {
    const report = liveReport({ ...answer, dimension_scores: { specificity: 12, negative_news: 25 } });
    expect(partScores(report)).toEqual([12, null, null, null, null]);
    expect(report.parts[1].level).toBeNull();
    expect(report.score).toBe(52);
  });

  it("has no score and no level when the server sent none", () => {
    const report = liveReport({ ...answer, score: null, dimension_scores: {} });
    expect(report.score).toBeNull();
    expect(report.level).toBeNull();
    expect(citationOf(report)).toContain("Example Energy, not scored.");
  });

  it("invents nothing for a bare answer", () => {
    const report = liveReport({ id: "x", company_name: "Example Energy", status: "completed" });
    expect(report).toMatchObject({ verdict: null, findings: [], sources: [], model: null, rubricVersion: null, date: null });
    expect(report.label).toBe("Live check.");
  });

  it("reads a damaged copy without falling over", () => {
    const report = liveReport({ ...answer, flags: [null, ...answer.flags], evidence: [null], events: [null] });
    expect(report.findings).toHaveLength(1);
  });

  it("calls a score without outside sources provisional", () => {
    expect(liveReport({ ...answer, evidence: [] }).provisional).toBe(true);
    expect(liveReport({ ...answer, evidence: [], score: null, dimension_scores: {} }).provisional).toBe(false);
  });

  it("says what was read: the page, search previews, or the text it was given", () => {
    const first = (payload, input) => liveReport({ ...answer, ...payload }, input).notChecked[0];
    const after = name => ({ events: [{ name }] });
    const ownPages = "Only the first 8,000 characters of the company’s own pages were read, and none of its PDF reports.";
    expect(first(after("page_found"))).toBe(ownPages);
    expect(first({}, { type: "company" })).toBe(ownPages);
    expect(first(after("manual_content"))).toContain("Only a text that someone gave the tool");
    expect(first({})).toBe("Only the start of the company’s own pages, or of a text that someone gave the tool, was read.");
    expect(first({ fail_reason: "scraping_snippet_fallback" })).toContain("Only search previews");
    expect(first({}, { type: "claim", text: "Net zero by 2040.", length: 17 })).toContain("Only the text you gave us");
    expect(first({}, { type: "pdf", length: 90000 })).toBe("Only the first 20,000 characters of the text you gave us were read.");
  });

  it("keeps the pages that were read, by website, and nothing that is no web address", () => {
    const pagesOf = pages => liveReport({ ...answer, events: [{ name: "page_found", data: { chars: 900, pages } }] }).pages;
    const [first, elsewhere, second] = ["https://www.ikea.com/global/en/", "https://about.ikea.com/", "https://www.ikea.com/sg/en/"];
    expect(pagesOf([first, elsewhere, second]))
      .toEqual([{ name: "ikea.com", links: [first, second] }, { name: "about.ikea.com", links: [elsewhere] }]);
    [undefined, first, [], ["", null, "http://", "javascript:alert(1)"]].forEach(pages => expect(pagesOf(pages)).toEqual([]));
    expect(liveReport(answer).pages).toEqual([]);
  });

  it("says how much was read when the model's plan did not take all of it", () => {
    const events = name => [{ name }, { name: "model_used", data: { model: "openai/gpt-oss-120b", shortened_to: 13372 } }];
    const first = (name, input) => liveReport({ ...answer, events: events(name) }, input).notChecked[0];
    expect(first("page_found"))
      .toBe("Only the first 13,372 characters of the company’s own pages were read, and none of its PDF reports.");
    expect(first("manual_content", { type: "claim", length: 25000 }))
      .toBe("Only the first 13,372 characters of the text you gave us were read.");
    expect(first("manual_content", { type: "pdf", length: 90000, pages: 80, pagesRead: 9 }))
      .toBe("Only the first 13,372 characters of the PDF’s text were read.");
    expect(first("manual_content")).toBe("Only the first 13,372 characters of the text that someone gave the tool were read.");
  });

  it("links what a finding quotes to its page, and what is missing to every page that was read", () => {
    const [first, second, elsewhere] = ["https://www.ikea.com/a", "https://www.ikea.com/b;c=1", "https://about.ikea.com/"];
    const findingFrom = (source, pages = [first, second, elsewhere]) => liveReport({
      ...answer, flags: [{ ...answer.flags[0], source }], events: [{ name: "page_found", data: { pages } }],
    }).findings[0];
    const words = `${second}#:~:text=big%20ambitions&text=committed%20to`;
    expect(findingFrom(`E-01; ${words}`)).toMatchObject({ sources: [1], pages: [{ name: "ikea.com, page\u00a02", href: words }], named: [] });
    expect(findingFrom("Company Content").pages).toEqual([
      { name: "ikea.com, page\u00a01", href: first }, { name: "ikea.com, page\u00a02", href: second }, { name: "about.ikea.com", href: elsewhere },
    ]);
    expect(findingFrom("Company Content; Company content, its website", [first]).pages).toEqual([{ name: "ikea.com", href: first }]);
    // What someone pasted stands right above the findings, so it needs no line of its own
    expect(findingFrom("Company Content", [])).toMatchObject({ sources: [], pages: [], named: [] });
  });

  it("shows a pasted claim again, but not the text of a whole PDF", () => {
    expect(liveReport(answer, { type: "claim", text: " Net zero by 2040. ", length: 19 }).pasted).toBe("Net zero by 2040.");
    expect(liveReport(answer, { type: "pdf", text: "Annual report…", length: 9000 }).pasted).toBeNull();
    expect(liveReport(answer).pasted).toBeNull();
  });

  it("reads reports saved by older versions of the site", () => {
    const report = liveReport({
      job_id: "old", headline: "Example Energy", score: 52, dimensionScores: SCORES,
      evidence: ["https://example.com/old"], flags: [{ type: "Something new", description: "Text." }],
    });
    expect(report).toMatchObject({ id: "old", company: "Example Energy", score: 52 });
    expect(report.sources[0]).toMatchObject({ title: "https://example.com/old", href: "https://example.com/old", weight: null });
    expect(report.findings[0]).toMatchObject({ title: "Something new", part: null, level: null });
  });

  it("never makes a dangerous address clickable", () => {
    const evidence = [{ ...answer.evidence[0], url: "javascript:alert(1)" }];
    expect(liveReport({ ...answer, evidence }).sources[0].href).toBeNull();
  });
});

describe("matchNamedSources", () => {
  const sources = [
    { n: 1, id: "E-01", title: "Verified emissions", publisher: "EU Registry" },
    { n: 2, id: "E-02", title: "Regulator opens inquiry", publisher: "Example Times" },
    { n: 3, id: "E-03", title: "A second story", publisher: "Example Times" },
  ];

  it("links a source by its id, its exact title or its exact publisher", () => {
    expect(matchNamedSources("E-02; verified emissions", sources)).toEqual({ numbers: [2, 1], pages: [], rest: [] });
    expect(matchNamedSources("EU Registry", sources)).toEqual({ numbers: [1], pages: [], rest: [] });
    ["E-01;E-02", "E-01 | E-02", "E-01, E-02; E-01;"].forEach(named => {
      expect(matchNamedSources(named, sources)).toEqual({ numbers: [1, 2], pages: [], rest: [] });
    });
  });

  it("keeps anything else as plain text, instead of guessing", () => {
    expect(matchNamedSources("EU Registry 2024 report; Example Times", sources))
      .toEqual({ numbers: [], pages: [], rest: ["EU Registry 2024 report", "Example Times"] });
    expect(matchNamedSources("", sources)).toEqual({ numbers: [], pages: [], rest: [] });
    expect(matchNamedSources(null, [])).toEqual({ numbers: [], pages: [], rest: [] });
  });

  it("links a page only when it was read, because a model can make up an address", () => {
    const read = [{ name: "acme.com", href: "https://acme.com/goals" }];
    ["https://acme.com/other", "https://acme.com/goals-2", "https://acme.com/goals?a=1", "acme.com", "javascript:alert(1)"].forEach(address => {
      expect(matchNamedSources(address, sources, read)).toEqual({ numbers: [], pages: [], rest: [address] });
    });
    expect(matchNamedSources("https://acme.com/goals", sources, read)).toEqual({ numbers: [], pages: read, rest: [] });
  });

  it("takes the word None for no source, not for the name of one", () => {
    for (const word of ["None", "none.", "N/A", "null", "Not applicable"]) {
      expect(matchNamedSources(word, sources)).toEqual({ numbers: [], pages: [], rest: [] });
    }
    expect(matchNamedSources("None; E-02", sources)).toEqual({ numbers: [2], pages: [], rest: [] });
    expect(matchNamedSources("None of the reports", sources)).toEqual({ numbers: [], pages: [], rest: ["None of the reports"] });
  });
});

describe("citations", () => {
  it("cites a live report with its score, scale and date", () => {
    expect(citationOf(liveReport(answer)))
      .toBe("Greenwashing Detector, live report: Example Energy, 52 of 100, medium risk of greenwashing. Scale v3.3. Checked 22 December 2026.");
  });

  it("cites a source with everything that is known about it", () => {
    const [full, bare] = liveReport({
      company_name: "Example Energy",
      evidence: [
        { title: "A story", org: "Example Times", date: "2026-11-03", url: "https://example.com" },
        { title: "A story" },
      ],
    }).sources;
    expect(sourceCitation(full)).toBe("A story. Example Times, 3 November 2026. https://example.com");
    expect(sourceCitation(bare)).toBe("A story");
  });
});
