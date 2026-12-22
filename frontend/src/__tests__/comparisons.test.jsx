// The pairs of reports compared last: what is kept, and what the page lists.
import { describe, it, expect } from "vitest";
import { changePair, loadComparisons, rememberPair, saveComparisons } from "../comparisons.js";
import { compareAddress, comparedIds, namesBoth, pairOptions, sampleRows, savedRows } from "../lib/reportRows.js";

const KEY = "gwd.comparisons";
const fakeStorage = initial => {
  const map = new Map(initial === undefined ? [] : [[KEY, initial]]);
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
};
const MOMENT = 1_000;
const WHILE = 60_000;

let clock = 0;

/** Opens one pair after the other, each for the same time. */
function look(pairs, { storage = fakeStorage(), each = WHILE } = {}) {
  clock += WHILE;
  for (const pair of pairs) {
    changePair(storage, clock);
    rememberPair(pair, storage, clock);
    clock += each;
  }
  return loadComparisons(storage);
}

describe("the pairs compared last", () => {
  it("come newest first, and each one once, whichever stands on the left", () => {
    expect(look([["bp", "shell"], ["hm", "tesla"], ["shell", "bp"]])).toEqual([["shell", "bp"], ["hm", "tesla"]]);
  });

  it("are six at most: the open one and five to list", () => {
    const pairs = Array.from({ length: 9 }, (_, index) => ["bp", `report-${index}`]);
    expect(look(pairs)).toEqual(pairs.slice(-6).reverse());
  });

  it("leave out a pair that was only on the way to another one", () => {
    const pairs = [["bp", "patagonia"], ["shell", "patagonia"], ["shell", "tesla"]];
    expect(look(pairs, { each: MOMENT })).toEqual([["shell", "tesla"]]);
    expect(look(pairs, { each: WHILE })).toHaveLength(3);
  });

  it("keep an older pair in its place when it was opened for a moment only", () => {
    const storage = fakeStorage(JSON.stringify([["bp", "hm"], ["shell", "tesla"]]));
    look([["shell", "tesla"], ["bp", "tesla"]], { storage, each: MOMENT });
    expect(loadComparisons(storage)).toEqual([["bp", "tesla"], ["bp", "hm"], ["shell", "tesla"]]);
  });

  it("survive a storage that is broken, full or forbidden", () => {
    for (const broken of ["not json", "{}", "null", '[1, null, "bp", ["bp"], ["bp", "bp"], ["bp", 7], ["", "bp"]]']) {
      expect(loadComparisons(fakeStorage(broken)), broken).toEqual([]);
    }
    const full = { getItem: () => null, setItem() { throw new Error("QuotaExceededError"); } };
    expect(() => rememberPair(["bp", "hm"], full)).not.toThrow();
    expect(loadComparisons(null)).toEqual([]);
    expect(() => saveComparisons([["bp", "hm"]], null)).not.toThrow();
  });
});

describe("what the Compare page makes of them", () => {
  const saved = (id, company, score, at) => ({
    job_id: id, company_name: company, completed_at: at, input: null,
    report: { id, company_name: company, status: "completed", score, completed_at: at, dimension_scores: {} },
  });
  const rows = [...sampleRows(), ...savedRows([
    saved("one", "Example Energy", 40, "2026-12-01T10:00:00Z"),
    saved("two", "Example Energy", 45, "2026-12-02T10:00:00Z"),
    saved("three", "Example Energy", 50, "2026-12-03T10:00:00Z"),
  ])];
  const labels = pairs => pairOptions(pairs, rows).map(option => option.label);

  it("lists only pairs whose reports are both still here", () => {
    expect(pairOptions([["bp", "deleted"], ["one", "bp"]], rows)).toEqual([
      { ids: ["one", "bp"], label: "Example Energy and BP" },
    ]);
  });

  it("tells two pairs of one company apart by score and date", () => {
    expect(labels([["one", "two"]])).toEqual(["Example Energy, two reports"]);
    expect(labels([["one", "two"], ["two", "three"]])).toEqual([
      "Example Energy, 40, 1 December 2026 and Example Energy, 45, 2 December 2026",
      "Example Energy, 45, 2 December 2026 and Example Energy, 50, 3 December 2026",
    ]);
  });

  it("opens the last pair when the address names none", () => {
    expect(comparedIds("")).toEqual(["bp", "patagonia"]);
    expect(comparedIds("", ["shell", "tesla"])).toEqual(["shell", "tesla"]);
    expect(comparedIds("?a=hm&b=bp", ["shell", "tesla"])).toEqual(["hm", "bp"]);
    expect(comparedIds("?a=tesla", ["shell", "tesla"])).toEqual(["tesla", "shell"]);
    expect(comparedIds("?b=hm", ["shell", "tesla"])).toEqual(["shell", "hm"]);
  });

  it("is only filled in when a side is missing, or the page would go on writing it", () => {
    ["", "?a=bp", "?a=&b=bp"].forEach(search => expect(namesBoth(search), search).toBe(false));
    // A browser writes the apostrophe in another way than encodeURIComponent does.
    ["?a=o%27x&b=bp", compareAddress("o'x", "bp").replace("/compare", "")]
      .forEach(search => expect(namesBoth(search), search).toBe(true));
  });
});
