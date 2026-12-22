// Watched companies, without the page around them.
//
// Watching is about the company, not one report: watching "Shell" means caring
// about the next check of Shell, whatever its id. The report it was watched
// from is the starting point; watchDelta compares it with the newest row:
//   no_new   no row, or the newest row is the starting point itself
//   same     a newer report has the same score
//   changed  delta = newer score - old score, so above 0 is worse
//   unknown  there is a newer report, but one of the two has no score
// Broken or full storage never reaches the page.
import { describe, it, expect } from "vitest";
import {
  loadWatchlist, saveWatchlist, toggleWatch, isWatched, watchDelta, watchSnapshot,
} from "../watchlist.js";
import { liveReport } from "../lib/report.js";

const snap = (company_name, score, job_id = "base-1") => ({
  company_name, score, job_id, completed_at: "2026-07-01T10:00:00+00:00",
});
const row = (company_name, score, job_id) => ({
  company_name, score, job_id, risk_level: "High Risk",
  completed_at: "2026-07-03T10:00:00+00:00",
});

describe("toggleWatch / isWatched", () => {
  it("adds a snapshot, then removes it on the second toggle", () => {
    let list = toggleWatch([], snap("Shell", 78));
    expect(list).toHaveLength(1);
    expect(isWatched(list, "Shell")).toBe(true);
    list = toggleWatch(list, snap("Shell", 78));
    expect(list).toEqual([]);
  });

  it("identity is company, trimmed and case-insensitive", () => {
    const list = toggleWatch([], snap("Shell", 78));
    expect(isWatched(list, "  shell ")).toBe(true);
    expect(toggleWatch(list, snap("SHELL", 80))).toEqual([]);
  });

  it("leaves other entries untouched and never mutates input", () => {
    const list = toggleWatch(toggleWatch([], snap("Shell", 78)), snap("Tesla", 44));
    const next = toggleWatch(list, snap("Shell", 78));
    expect(next.map(w => w.company_name)).toEqual(["Tesla"]);
    expect(list).toHaveLength(2);
  });
});

describe("watchDelta", () => {
  const base = snap("Shell", 78, "base-1");

  it("no history for the company → no_new", () => {
    expect(watchDelta(base, [row("Tesla", 44, "t-1")]).status).toBe("no_new");
  });

  it("newest row is the baseline job itself → no_new", () => {
    const d = watchDelta(base, [row("Shell", 78, "base-1")]);
    expect(d.status).toBe("no_new");
  });

  it("a different, newer run → changed, delta = latest − baseline", () => {
    const d = watchDelta(base, [row("Shell", 72, "new-1"), row("Shell", 78, "base-1")]);
    expect(d.status).toBe("changed");
    expect(d.delta).toBe(-6);
    expect(d.latest.job_id).toBe("new-1");
  });

  it("a new run on the same score → same", () => {
    const d = watchDelta(base, [row("Shell", 78, "new-2")]);
    expect(d.status).toBe("same");
    expect(d.delta).toBe(0);
  });

  it("company match is trimmed and case-insensitive", () => {
    const d = watchDelta(base, [row("  SHELL ", 70, "new-3")]);
    expect(d.status).toBe("changed");
    expect(d.delta).toBe(-8);
  });

  it("a score that is missing on either side → unknown, never a change from 0", () => {
    expect(watchDelta(base, [row("Shell", null, "new-4")])).toMatchObject({ status: "unknown", delta: null });
    expect(watchDelta(snap("Shell", null), [row("Shell", 70, "new-5")]).status).toBe("unknown");
  });
});

describe("watchSnapshot", () => {
  it("remembers the report a company is watched from", () => {
    const report = liveReport({
      id: "job-1", company_name: "Example Energy", score: 46, completed_at: "2026-10-03T09:00:00Z",
    });
    const entry = watchSnapshot(report);
    expect(entry).toMatchObject({
      company_name: "Example Energy", job_id: "job-1", score: 46, completed_at: "2026-10-03T09:00:00Z",
    });
    expect(watchDelta(entry, [row("Example Energy", 52, "job-2")])).toMatchObject({ status: "changed", delta: 6 });
  });
});

describe("storage glue degrades, never throws", () => {
  const fake = (initial) => {
    const m = new Map(initial ? [["gwd.watchlist", initial]] : []);
    return {
      getItem: k => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => m.set(k, v),
      _map: m,
    };
  };

  it("roundtrips through save/load", () => {
    const s = fake();
    saveWatchlist([snap("Shell", 78)], s);
    expect(loadWatchlist(s).map(w => w.company_name)).toEqual(["Shell"]);
  });

  it("corrupt JSON loads as an empty list", () => {
    expect(loadWatchlist(fake("{nope"))).toEqual([]);
  });

  it("skips an entry without a name, so one of them can't break the page", () => {
    const entries = [null, "Shell", {}, { company_name: 7 }, { company_name: " " }, snap("Shell", 78)];
    expect(loadWatchlist({ getItem: () => JSON.stringify(entries) })).toEqual([snap("Shell", 78)]);
  });

  it("a non-array payload loads as an empty list", () => {
    expect(loadWatchlist(fake('{"a":1}'))).toEqual([]);
  });

  it("missing storage (SSR / privacy mode) → [] and silent save", () => {
    expect(loadWatchlist(null)).toEqual([]);
    expect(() => saveWatchlist([snap("Shell", 78)], null)).not.toThrow();
  });

  it("a throwing setItem (quota) is swallowed", () => {
    const s = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
    expect(() => saveWatchlist([snap("Shell", 78)], s)).not.toThrow();
  });
});
