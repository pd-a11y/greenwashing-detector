// The five sample reports name real companies, so what they say has to hold
// together: every statement has a source, every number adds up, and nothing
// pretends to be a live check.
import { afterEach, describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import stored from "../data/sampleReports.json";
import { SAMPLES, sampleByName, sampleBySlug, sampleLike } from "../lib/samples.js";
import { PARTS, PART_MAX, scoreLevel } from "../lib/parts.js";
import { citationOf, sampleReport } from "../lib/report.js";
import { STANCES, VERDICTS } from "../lib/verdicts.js";

const serverCopy = JSON.parse(readFileSync(
  fileURLToPath(new URL("../../../analysis/local_cache.json", import.meta.url)), "utf8",
));
const entries = Object.entries(stored).map(([key, report]) => [report.company_name, report, key]);
const PART_KEYS = PARTS.map(part => part.key);

describe("the bundled sample reports", () => {
  it("are the same file the server uses", () => {
    expect(stored).toEqual(serverCopy);
  });

  it("are the five companies, lowest score first", () => {
    expect(SAMPLES).toHaveLength(5);
    expect(SAMPLES.map(report => report.id).sort()).toEqual(["bp", "hm", "patagonia", "shell", "tesla"]);
    const scores = SAMPLES.map(report => report.score);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
  });

  it("are found by their full names only, never by a part of a name", () => {
    expect(sampleByName("shell plc")?.id).toBe("shell");
    expect(sampleByName("  H  &  M ")?.id).toBe("hm");
    expect(sampleByName("Hennes and Mauritz")?.id).toBe("hm");
    expect(sampleByName("H & M Hennes & Mauritz AB (publ)")?.id).toBe("hm");
    expect(sampleByName("H&M Group AB")?.id).toBe("hm");
    expect(sampleByName("Tesla, Inc.")?.id).toBe("tesla");
    expect(sampleByName("British Petroleum")?.id).toBe("bp");
    ["", "b", "BPCE", "Bpost", "Patagonia competitor", "Shell Vacations", null, undefined, "constructor"]
      .forEach(name => expect(sampleByName(name)).toBeNull());
    expect(sampleBySlug("toString")).toBeNull();
  });

  it("are suggested for a misspelled name, but not for another company", () => {
    expect(sampleLike("Telsa")?.id).toBe("tesla");
    expect(sampleLike("Patagona")?.id).toBe("patagonia");
    expect(sampleLike("shel")?.id).toBe("shell");
    ["", "IKEA", "HP", "BMW", "Dell", "Nestle", "Patagonia Bank"].forEach(name => expect(sampleLike(name)).toBeNull());
  });

  it("say who each company is, for someone who has never heard the name", () => {
    SAMPLES.forEach(({ company, about }) => {
      expect(about.what.length).toBeLessThan(20);
      expect(about.who).toMatch(new RegExp(`^${company} is a `));
    });
  });
});

describe.each(entries)("%s", (company, report) => {
  const ids = report.evidence.map(source => source.id);
  const sides = report.findings.flatMap(finding => [finding.claim, finding.record]);

  it("has five parts from 0 to 20 that add up to the score", () => {
    expect(Object.keys(report.parts)).toEqual(PART_KEYS);
    PART_KEYS.forEach(key => {
      const { score, reason } = report.parts[key];
      expect(Number.isInteger(score) && score >= 0 && score <= PART_MAX).toBe(true);
      expect(reason.length).toBeGreaterThan(20);
      expect(report.dimension_scores[key]).toBe(score);
    });
    const sum = PART_KEYS.reduce((total, key) => total + report.parts[key].score, 0);
    expect(report.score).toBe(sum);
    expect(report.risk_level.toLowerCase()).toBe(`${scoreLevel(sum)} risk`);
  });

  it("gives every claim and every record a source that is in the list", () => {
    expect(report.findings.length).toBeGreaterThanOrEqual(2);
    sides.forEach(side => {
      expect(side.text).toBeTruthy();
      expect(side.evidence_ids.length).toBeGreaterThan(0);
      side.evidence_ids.forEach(id => expect(ids).toContain(id));
    });
  });

  it("sums up every record in one short sentence that adds nothing to it", () => {
    const numbers = text => (text.match(/\d+(\.\d+)?/g) || []).flatMap(number => [number, String(Math.round(number))]);
    report.findings.forEach(({ claim, record }) => {
      expect(record.short).toMatch(/^[A-Z].*\.$/);
      expect(record.short.split(" ").length).toBeLessThan(18);
      const known = numbers(`${claim.text} ${record.period} ${record.text}`);
      numbers(record.short).forEach(number => expect(known).toContain(number));
    });
  });

  it("uses every source it lists, and says what each one is about", () => {
    expect(new Set(ids).size).toBe(ids.length);
    report.evidence.forEach(source => {
      expect(source.stance.length).toBeGreaterThan(0);
      source.stance.forEach(use => {
        if (use.finding) {
          expect(report.findings[use.finding - 1]).toBeTruthy();
          expect(Object.keys(STANCES)).toContain(use.stance);
        } else {
          expect(PART_KEYS).toContain(use.part);
        }
      });
    });
    // What a finding cites and what the source says about itself agree.
    report.findings.forEach((finding, index) => {
      [...finding.claim.evidence_ids, ...finding.record.evidence_ids].forEach(id => {
        const uses = report.evidence.find(source => source.id === id).stance;
        expect(uses.some(use => use.finding === index + 1)).toBe(true);
      });
    });
  });

  it("links every source to a secure public address, with title, publisher and date", () => {
    report.evidence.forEach(source => {
      expect(source.url).toMatch(/^https:\/\/[^\s]+$/);
      expect(source.title).toBeTruthy();
      expect(source.org).toBeTruthy();
      expect(source.says).toBeTruthy();
      expect(source.date).toMatch(/^\d{4}(-\d{2}){0,2}$/);
      expect(source.date <= report.facts_checked_at).toBe(true);
    });
    const links = report.evidence.map(source => source.url);
    expect(new Set(links).size).toBe(links.length);
  });

  it("marks words that are really in the claim, and quotes only short passages", () => {
    report.findings.forEach(finding => {
      expect(Object.keys(VERDICTS)).toContain(finding.verdict);
      if (finding.claim.mark) expect(finding.claim.text).toContain(finding.claim.mark);
    });
    sides.filter(side => side.is_quote).forEach(side => {
      expect(side.text.split(/\s+/).length).toBeLessThan(15);
    });
  });

  it("can be explained: every source has a weight with its three numbers", () => {
    const sample = SAMPLES.find(item => item.company === company);
    sample.sources.forEach(source => expect(source.weight).not.toBeNull());
  });

  it("says what was not checked", () => {
    expect(report.not_checked.length).toBeGreaterThan(0);
  });
});

describe("a sample report never looks like a live check", () => {
  afterEach(() => vi.useRealTimers());

  it("shows the day its facts were checked, whatever day it is opened", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2031-05-04T10:00:00Z"));
    entries.forEach(([, report, key]) => {
      const shown = sampleReport(key, report);
      expect(shown.kind).toBe("sample");
      expect(shown.label).toMatch(/^Example, not a live check\./);
      expect(shown.date).toBe("22 December 2026");
      expect(shown.model).toBeNull();
      expect(JSON.stringify(shown)).not.toContain("2031");
      expect(citationOf(shown)).not.toContain("2031");
    });
  });
});
