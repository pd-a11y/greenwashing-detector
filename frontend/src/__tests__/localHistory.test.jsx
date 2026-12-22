import { describe, it, expect } from "vitest";
import {
  LOCAL_HISTORY_LIMIT, deleteLocalReport, findLocalReport, loadLocalHistory,
  mergeHistoryRows, restoreLocalReport, saveLocalReport,
} from "../localHistory.js";

const fakeStorage = (initial) => {
  const map = new Map(initial ? [["gwd.analysisHistory.v1", initial]] : []);
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, value),
  };
};

const report = (id, company = "Example Energy", score = 52) => ({
  id, company_name: company, headline: company, score,
  riskLevel: "Medium Risk", risk_level: "Medium Risk", flags: [], evidence: [],
});

describe("browser report history", () => {
  it("roundtrips a full report snapshot", () => {
    const storage = fakeStorage();
    saveLocalReport(report("job-1"), storage, "2026-07-19T10:00:00Z");
    const [row] = loadLocalHistory(storage);
    expect(row).toMatchObject({
      job_id: "job-1", company_name: "Example Energy", score: 52,
      completed_at: "2026-07-19T10:00:00Z", source: "local",
    });
    expect(row.report.id).toBe("job-1");
  });

  it("keeps what the person gave us next to the report", () => {
    const storage = fakeStorage();
    const input = { type: "claim", text: "Net zero by 2040.", length: 17 };
    saveLocalReport(report("job-1"), storage, "2026-07-19T10:00:00Z", input);
    expect(findLocalReport("job-1", storage).input).toEqual(input);
    expect(findLocalReport("job-2", storage)).toBeNull();
  });

  it("hides copies of the sample reports that older versions saved", () => {
    const old = [
      { job_id: "pre-cached:shell", company_name: "Shell", score: 78, report: report("pre-cached:shell", "Shell", 78) },
      { job_id: "job-1", company_name: "Example Energy", score: 52, report: report("job-1") },
    ];
    const storage = fakeStorage(JSON.stringify(old));
    expect(loadLocalHistory(storage).map(row => row.job_id)).toEqual(["job-1"]);
    expect(findLocalReport("pre-cached:shell", storage)).toBeNull();
  });

  it("moves a repeated job to the front instead of duplicating it", () => {
    const storage = fakeStorage();
    saveLocalReport(report("a", "A"), storage, "2026-07-19T10:00:00Z");
    saveLocalReport(report("b", "B"), storage, "2026-07-19T10:01:00Z");
    saveLocalReport(report("a", "A", 80), storage, "2026-07-19T10:02:00Z");
    expect(loadLocalHistory(storage).map(row => row.job_id)).toEqual(["a", "b"]);
    expect(loadLocalHistory(storage)[0].score).toBe(80);
  });

  it("deletes one report, and puts it back at the place its date gives it", () => {
    const storage = fakeStorage();
    ["a", "b", "c"].forEach((id, minute) => {
      saveLocalReport(report(id, id), storage, `2026-07-19T10:0${minute}:00Z`);
    });
    const row = findLocalReport("b", storage);
    deleteLocalReport("b", storage);
    expect(loadLocalHistory(storage).map(item => item.job_id)).toEqual(["c", "a"]);
    restoreLocalReport(row, storage);
    expect(loadLocalHistory(storage).map(item => item.job_id)).toEqual(["c", "b", "a"]);
  });

  it("caps storage and safely ignores corrupt or malformed payloads", () => {
    const storage = fakeStorage();
    for (let i = 0; i < LOCAL_HISTORY_LIMIT + 3; i += 1) {
      saveLocalReport(report(`j-${i}`, `Company ${i}`), storage, `2026-07-19T10:${String(i).padStart(2, "0")}:00Z`);
    }
    expect(loadLocalHistory(storage)).toHaveLength(LOCAL_HISTORY_LIMIT);
    expect(loadLocalHistory(fakeStorage("{broken"))).toEqual([]);
    expect(loadLocalHistory(fakeStorage('[{"job_id":"thin-only"}]'))).toEqual([]);
    expect(loadLocalHistory(fakeStorage(JSON.stringify([{
      job_id: "a", company_name: "Example Energy", report: report("different"),
    }])))).toEqual([]);
  });

  it("never lets unavailable storage or quota errors break completion", () => {
    expect(saveLocalReport(report("a"), null)).toEqual([]);
    expect(deleteLocalReport("a", null)).toEqual([]);
    const throwing = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
    expect(() => saveLocalReport(report("a"), throwing)).not.toThrow();
  });
});

describe("mergeHistoryRows", () => {
  it("combines local and backend history newest-first", () => {
    const local = [{
      job_id: "local-1", company_name: "Shell", score: 78,
      risk_level: "High Risk", completed_at: "2026-07-19T10:00:00Z",
      source: "local", report: report("local-1"),
    }];
    const remote = [{
      job_id: "remote-1", company_name: "Tesla", score: 44,
      risk_level: "Medium Risk", completed_at: "2026-07-19T11:00:00Z",
      source: "relay",
    }];
    expect(mergeHistoryRows(remote, local).map(row => row.job_id))
      .toEqual(["remote-1", "local-1"]);
  });

  it("deduplicates matching jobs while retaining the offline snapshot", () => {
    const snapshot = report("same", "Shell", 78);
    const local = [{
      job_id: "same", company_name: "Shell", score: 78,
      completed_at: "2026-07-19T11:00:00Z", source: "local", report: snapshot,
    }];
    const remote = [{
      job_id: "same", company_name: "Shell", score: 79,
      completed_at: "2026-07-19T10:00:00Z", source: "db",
    }];
    const [row] = mergeHistoryRows(remote, local);
    expect(row).toMatchObject({ job_id: "same", score: 79, source: "db" });
    expect(row.report).toBe(snapshot);
  });
});
