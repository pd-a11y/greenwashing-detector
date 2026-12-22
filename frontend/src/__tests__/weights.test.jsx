// How the weight of a source is explained. A weight nobody can explain is not
// shown, and a rule that moved it is always named.
import { describe, it, expect } from "vitest";
import { explainWeight } from "../lib/weights.js";

const source = {
  kind: "News", reliability: 0.6, recency: 0.95, relevance: 0.8, weight: 0.74,
};

describe("explainWeight", () => {
  it("shows the three numbers with their shares", () => {
    const { total, rows, sum, rule } = explainWeight(source);
    expect(total).toBe("0.74");
    expect(rows).toEqual([
      { name: "Reliability", value: "0.60", share: "0.45" },
      { name: "Recency", value: "0.95", share: "0.20" },
      { name: "Relevance", value: "0.80", share: "0.35" },
    ]);
    expect(sum).toBeNull();
    expect(rule).toBeNull();
  });

  it("says so when the kind of source raised or lowered the weight", () => {
    const filing = explainWeight({ kind: "Filing", reliability: 0.9, recency: 0.5, relevance: 0.7, weight: 0.85 });
    expect(filing.sum).toBe("0.75");
    expect(filing.rule).toBe("A filing never counts for less than 0.85.");

    const news = explainWeight({ kind: "News", reliability: 0.85, recency: 0.95, relevance: 0.9, weight: 0.8 });
    expect(news.sum).toBe("0.89");
    expect(news.rule).toBe("A news article never counts for more than 0.80.");
  });

  it("shows nothing instead of a guess when a number is missing or impossible", () => {
    ["weight", "reliability", "recency", "relevance"].forEach(field => {
      [undefined, null, NaN, "0.8", -0.1, 1.2].forEach(value => {
        expect(explainWeight({ ...source, [field]: value })).toBeNull();
      });
    });
    expect(explainWeight()).toBeNull();
  });

  it("explains a kind it doesn't know without inventing a rule for it", () => {
    expect(explainWeight({ ...source, kind: "Podcast" }).rule).toBeNull();
  });
});
