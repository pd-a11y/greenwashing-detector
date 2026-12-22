// The site and the server describe the same scale.
//
// analysis/packs/greenwash/pack.json is what the server scores with. The site
// has its own copy of the names, limits and weights, because it also works
// without the server. These tests keep the two in step, so a change on one
// side is a red test and not a report that explains the wrong thing.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  PARTS, PART_LIMITS, PART_MAX, SCORE_LIMITS, partLevel, riskWord, scoreLevel,
} from "../lib/parts.js";
import { SOURCE_KINDS, WEIGHT_SHARES } from "../lib/weights.js";
import { RUBRIC_VERSION } from "../lib/report.js";

// The path starts at this file, not at the folder the tests are run from.
const read = path => readFileSync(fileURLToPath(new URL(`../../../analysis/${path}`, import.meta.url)), "utf-8");
const pack = JSON.parse(read("packs/greenwash/pack.json"));

describe("the site's copy of the scale", () => {
  it("has the five parts of the pack, with the same names, in the same order", () => {
    expect(PARTS.map(part => ({ key: part.key, label: part.name })))
      .toEqual(pack.dimensions.map(({ key, label }) => ({ key, label })));
  });

  it("knows every kind of finding the server can send", () => {
    expect(PARTS.map(part => part.flag)).toEqual(pack.flag_types);
  });

  it("counts each part from 0 to the same maximum, and five of them make 100", () => {
    expect(PART_MAX).toBe(pack.dimension_max);
    expect(PART_MAX * PARTS.length).toBe(100);
  });

  it("draws the line between low, medium and high at the same score", () => {
    expect(pack.risk_bands.map(band => [band.max, band.label])).toEqual([
      [SCORE_LIMITS.low, "Low Risk"], [SCORE_LIMITS.medium, "Medium Risk"], [100, "High Risk"],
    ]);
    expect(pack.part_bands.map(band => [band.max, band.label])).toEqual([
      [PART_LIMITS.low, "low"], [PART_LIMITS.medium, "medium"], [PART_MAX, "high"],
    ]);
  });

  it("weighs sources with the same shares and ranges", () => {
    expect(WEIGHT_SHARES).toEqual(pack.weights.components);
    expect(Object.fromEntries(Object.entries(SOURCE_KINDS).map(([kind, { range }]) => [kind, range])))
      .toEqual(pack.weights.bands);
    expect(Object.fromEntries(Object.entries(SOURCE_KINDS).map(([kind, { reliability }]) => [kind, reliability])))
      .toEqual(pack.weights.kind_reliability);
  });

  it("names the version of the scale the server uses", () => {
    expect(RUBRIC_VERSION).toBe(pack.rubric_version);
  });

  it("shows the same three levels per part as the prompt: 0, 10 and 20", () => {
    const rubric = read(pack.prompt);
    PARTS.forEach(part => {
      expect(part.levels.map(([points]) => points)).toEqual([0, 10, 20]);
      expect(rubric).toContain(part.key);
    });
  });
});

describe("levels", () => {
  it("puts the limits themselves in the lower level", () => {
    expect([0, 30, 31, 60, 61, 100].map(scoreLevel))
      .toEqual(["low", "low", "medium", "medium", "high", "high"]);
    expect([0, 6, 7, 12, 13, 20].map(partLevel))
      .toEqual(["low", "low", "medium", "medium", "high", "high"]);
  });

  it("has no level for a missing score, and never calls it 0", () => {
    [null, undefined, NaN, "72"].forEach(value => {
      expect(scoreLevel(value)).toBeNull();
      expect(riskWord(value)).toBe("Not scored");
    });
    expect(riskWord(0)).toBe("Low risk");
  });
});
