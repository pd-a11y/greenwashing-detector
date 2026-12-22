// The rows of the Reports page: which reports are listed, which two are picked,
// and what changed for a watched company.
import { describe, it, expect } from "vitest";
import {
  compareAddress, pickedIds, pickedNames, reportsAddress, rowOptions, sampleRows, savedRows, serverRows,
  togglePick, watchNotes,
} from "../lib/reportRows.js";
import { SAMPLES } from "../lib/samples.js";

const saved = (id, company, score, at) => ({
  job_id: id, company_name: company, completed_at: at, source: "local", input: null,
  report: { id, company_name: company, status: "completed", score, completed_at: at, dimension_scores: {} },
});
const listed = (id, company, score, at) => ({ job_id: id, company_name: company, score, completed_at: at, source: "db" });

describe("the lists", () => {
  it("shows the five samples, lowest score first, and says what each company sells", () => {
    const rows = sampleRows();
    expect(rows.map(row => row.id)).toEqual(SAMPLES.map(sample => sample.id));
    expect(rows.map(row => row.score)).toEqual(rows.map(row => row.score).sort((a, b) => a - b));
    rows.forEach(row => expect(row).toMatchObject({ about: expect.stringMatching(/^[A-Z][a-z ]+$/), when: null }));
  });

  it("shows saved reports newest first and skips what can't be read", () => {
    const rows = savedRows([
      saved("a", "Example Energy", 40, "2026-12-01T10:00:00Z"),
      { job_id: "broken", company_name: "Broken", report: null },
      saved("b", "Example Foods", 50, "2026-12-02T10:00:00Z"),
    ]);
    expect(rows.map(row => row.id)).toEqual(["b", "a"]);
  });

  it("lists a report from the server only when this browser has no copy", () => {
    const here = savedRows([saved("a", "Example Energy", 40, "2026-12-01T10:00:00Z")]);
    const rows = serverRows([
      listed("a", "Example Energy", 40, "2026-12-01T10:00:00Z"),
      listed("b", "Example Foods", 50, "2026-12-02T10:00:00Z"),
      { company_name: "No id" }, { job_id: "no-name" }, null,
    ], here);
    expect(rows.map(row => row.id)).toEqual(["b"]);
  });

  it("keeps a missing score missing", () => {
    const [row] = serverRows([listed("b", "Example Foods", null, "2026-12-02T10:00:00Z")], []);
    expect(row).toMatchObject({ score: null, level: null });
  });

  it("marks a score from the server as provisional when it had no outside sources", () => {
    const item = listed("b", "Example Foods", 50, "2026-12-02T10:00:00Z");
    const provisional = more => serverRows([{ ...item, ...more }], [])[0].provisional;
    expect(provisional({ provisional: true })).toBe(true);
    expect(provisional({ provisional: true, score: null })).toBe(false);
    expect(provisional({})).toBe(false);
  });
});

describe("picking two", () => {
  it("adds, removes, and lets a third pick replace the oldest", () => {
    expect(togglePick([], "bp")).toEqual(["bp"]);
    expect(togglePick(["bp"], "shell")).toEqual(["bp", "shell"]);
    expect(togglePick(["bp", "shell"], "tesla")).toEqual(["shell", "tesla"]);
    expect(togglePick(["bp", "shell"], "bp")).toEqual(["shell"]);
  });

  it("keeps the picks in the address", () => {
    expect(reportsAddress(["bp", "a/b"])).toBe("/reports?pick=bp,a%2Fb");
    expect(pickedIds("?pick=bp,a%2Fb")).toEqual(["bp", "a/b"]);
    expect(reportsAddress([])).toBe("/reports");
    expect(compareAddress("bp", "a&b")).toBe("/compare?a=bp&b=a%26b");
  });

  it("reads a broken address without falling over", () => {
    expect(pickedIds("")).toEqual([]);
    expect(pickedIds("?pick=,,bp,bp")).toEqual(["bp"]);
    expect(pickedIds("?pick=a,b,c")).toEqual(["b", "c"]);
  });

  it("names what is picked", () => {
    const [first, second] = sampleRows();
    expect(pickedNames([first])).toBe(first.company);
    expect(pickedNames([first, second])).toBe(`${first.company} and ${second.company}`);
    expect(pickedNames([first, first])).toBe(`${first.company}, two reports`);
  });

  it("tells two checks of one day apart by their time", () => {
    const rows = savedRows([
      saved("a", "Example Energy", 40, "2026-12-01T10:00:00Z"),
      saved("b", "Example Energy", 40, "2026-12-01T11:30:00Z"),
    ]);
    const labels = rowOptions(rows).map(option => option.label);
    expect(new Set(labels).size).toBe(2);
    labels.forEach(label => expect(label).toMatch(/^Example Energy, 40, 1 December 2026, \d\d:\d\d$/));
  });
});

describe("watched companies", () => {
  const entry = { company_name: "Example Energy", job_id: "old", score: 66, completed_at: "2026-10-03T09:00:00Z" };
  const noteFor = (...rows) => watchNotes([entry], savedRows(rows))[0].text;

  it("says which way the score went since then", () => {
    expect(noteFor(saved("new", "Example Energy", 72, "2026-12-01T10:00:00Z"))).toBe("Up 6 since 3 October 2026");
    expect(noteFor(saved("new", "Example Energy", 60, "2026-12-01T10:00:00Z"))).toBe("Down 6 since 3 October 2026");
    expect(noteFor(saved("new", "Example Energy", 66, "2026-12-01T10:00:00Z"))).toBe("Same score since 3 October 2026");
  });

  it("says when there is nothing newer, also when an older report turns up", () => {
    expect(noteFor()).toBe("No newer check since 3 October 2026");
    expect(noteFor(saved("older", "Example Energy", 20, "2026-01-01T10:00:00Z"))).toBe("No newer check since 3 October 2026");
  });

  it("does not turn a missing score into a change", () => {
    expect(noteFor(saved("new", "Example Energy", null, "2026-12-01T10:00:00Z"))).toContain("no two scores to compare");
  });
});
