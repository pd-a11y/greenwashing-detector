// The conclusion on the Compare page. Every sentence has to follow from the two
// reports, and must never say more than they do.
import { describe, it, expect } from "vitest";
import { compareReports } from "../lib/compare.js";
import { liveReport } from "../lib/report.js";
import { sampleBySlug } from "../lib/samples.js";
import { PARTS } from "../lib/parts.js";

/** A live report with these five part scores, in the usual order. */
const report = (company, scores, more = {}) => liveReport({
  id: more.id || company, company_name: company, status: "completed",
  completed_at: more.at === undefined ? "2026-12-01T10:00:00Z" : more.at,
  score: more.score ?? scores.reduce((sum, value) => sum + value, 0),
  dimension_scores: Object.fromEntries(PARTS.map((part, index) => [part.key, scores[index]])),
  flags: (more.flags || []).map(type => ({ type, severity: "medium", description: `About ${type}.` })),
  evidence: [], events: more.events, fail_reason: more.reason,
}, more.input);

const [NORTH, SOUTH] = ["North Energy", "South Energy"];

describe("two companies", () => {
  it("names the higher score first, whichever side it is on", () => {
    const high = report(NORTH, [18, 10, 10, 10, 10]);
    const low = report(SOUTH, [8, 8, 8, 8, 8]);
    const words = "North Energy scores 18 points higher than South Energy. The widest gap is vague claims, 18 against 8.";
    expect(compareReports(high, low).conclusion).toBe(words);
    expect(compareReports(low, high).conclusion).toBe(words);
  });

  it("keeps the two sides in the order they were picked", () => {
    const { title, sides } = compareReports(report(SOUTH, [1, 1, 1, 1, 1]), report(NORTH, [2, 2, 2, 2, 2]));
    expect(title).toBe("South Energy and North Energy");
    expect(sides.map(side => side.name)).toEqual([SOUTH, NORTH]);
  });

  it("writes one point as one point", () => {
    expect(compareReports(report(NORTH, [9, 8, 8, 8, 8]), report(SOUTH, [8, 8, 8, 8, 8])).conclusion)
      .toContain("scores 1 point higher than");
  });

  it("says so when two totals are the same but the parts are not", () => {
    const { conclusion } = compareReports(report(NORTH, [12, 8, 8, 8, 8]), report(SOUTH, [8, 12, 8, 8, 8]));
    expect(conclusion).toContain("North Energy and South Energy have the same score, 44.");
    expect(conclusion).toContain("The widest gaps are vague claims, 12 against 8, and conflicting data, 8 against 12.");
  });

  it("counts the other parts with the same gap instead of hiding them", () => {
    const { conclusion } = compareReports(report(NORTH, [12, 12, 12, 8, 8]), report(SOUTH, [8, 8, 8, 8, 8]));
    expect(conclusion).toContain("One more part has the same gap.");
  });

  it("finds no gap where everything is equal", () => {
    const same = [8, 8, 8, 8, 8];
    const { conclusion, parts } = compareReports(report(NORTH, same), report(SOUTH, same));
    expect(conclusion).toBe("North Energy and South Energy have the same score, 40. They are equal in every part.");
    expect(parts.map(part => part.difference)).toEqual(Array(5).fill("Equal"));
  });
});

describe("a missing score", () => {
  it("compares nothing when one report was not scored", () => {
    const nothing = report(SOUTH, [], { score: undefined });
    const unscored = { ...nothing, score: null, level: null };
    const result = compareReports(report(NORTH, [8, 8, 8, 8, 8]), unscored);
    expect(result.conclusion).toBe("South Energy was not scored, so there is nothing to compare.");
    expect(result.parts).toEqual([]);
  });

  it("leaves a missing part out and says why, instead of counting it as 0", () => {
    const partly = report(SOUTH, [8, 8, 8, 8, undefined], { score: 40 });
    const { conclusion, parts } = compareReports(report(NORTH, [9, 8, 8, 8, 8]), partly);
    const missing = parts.find(part => part.key === "greenwashing_language");
    expect(missing).toMatchObject({ gap: null, difference: null });
    expect(missing.scores.map(side => side.score)).toEqual([8, null]);
    expect(conclusion).toContain("Loaded wording is left out, because South Energy has no score for it.");
  });
});

describe("one company twice", () => {
  const october = more => report(NORTH, [15, 12, 10, 19, 10], { id: "a", at: "2026-10-03T09:00:00Z", ...more });
  const december = more => report(NORTH, [15, 18, 10, 19, 10], { id: "b", at: "2026-12-01T09:00:00Z", ...more });

  it("puts the earlier check on the left, whichever was picked first", () => {
    const { kind, title, sides, conclusion } = compareReports(december(), october());
    expect(kind).toBe("checks");
    expect(title).toBe("North Energy, two checks");
    expect(sides.map(side => side.report.id)).toEqual(["a", "b"]);
    expect(conclusion).toBe("The score went up 6 points, from 66 to 72.");
  });

  it("gives the difference as the change since the earlier check", () => {
    const { parts } = compareReports(october(), december());
    expect(parts.find(part => part.key === "data_consistency").difference).toBe("+6");
  });

  it("never calls a finding resolved because a later check doesn't mention it", () => {
    const { sides } = compareReports(october({ flags: ["Vague Claims"] }), december({ flags: ["Negative News"] }));
    expect(Object.values(sides[0].notes)).toEqual(["Not raised in the later check."]);
    expect(Object.values(sides[1].notes)).toEqual(["New in the later check."]);
    expect(JSON.stringify(sides)).not.toMatch(/resolved|fixed/i);
  });

  it("warns when the two checks did not read the same thing", () => {
    const page = { input: { type: "company" } };
    const claim = text => ({ input: { type: "claim", text, length: text.length } });
    expect(compareReports(october(page), december(claim("Net zero by 2045."))).caution).toContain("a pasted text");
    expect(compareReports(october(claim("One text.")), december(claim("Another."))).caution).toContain("different texts");
    expect(compareReports(october(claim("One text.")), december(claim("One text."))).caution).toBeNull();
    expect(compareReports(october(page), december({ ...page, reason: "scraping_snippet_fallback" })).caution)
      .toContain("only search previews");
  });
});

it("a sample and a live check of one company are told apart, with a warning", () => {
  const { kind, caution, sides } = compareReports(sampleBySlug("bp"), report("BP", [20, 20, 20, 20, 20]));
  expect(kind).toBe("sample");
  expect(sides.map(side => side.name)).toEqual(["Sample report", "Live check"]);
  expect(caution).toContain("not by a live check");
});
