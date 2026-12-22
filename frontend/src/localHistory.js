// Reports saved in this browser.
//
// Every check that finishes here is kept as a full copy, so it can be opened,
// compared and deleted without the server. The five sample reports are not
// saved: they come with the site.
import { storedChanges } from "./lib/stored.js";

const KEY = "gwd.analysisHistory.v1";
export const LOCAL_HISTORY_LIMIT = 20;
const changes = storedChanges(KEY);

/** Run a function whenever the saved reports change, here or in another tab. */
export const onLocalHistoryChange = changes.listen;

const defaultStorage = () =>
  (typeof localStorage !== "undefined" ? localStorage : null);

const timeValue = value => {
  const parsed = Date.parse(value || "");
  return Number.isFinite(parsed) ? parsed : 0;
};

// Older versions of the site saved the sample reports too, as "pre-cached:shell".
const isOldSampleCopy = row => String(row?.job_id).startsWith("pre-cached:");

const validRow = row => {
  const reportId = row?.report?.id || row?.report?.job_id;
  return Boolean(
    row?.job_id && row?.company_name && reportId &&
    String(reportId) === String(row.job_id) && !isOldSampleCopy(row)
  );
};

export function loadLocalHistory(storage = defaultStorage()) {
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter(validRow).slice(0, LOCAL_HISTORY_LIMIT) : [];
  } catch {
    return [];
  }
}

const write = (rows, storage) => {
  try {
    storage.setItem(KEY, JSON.stringify(rows));
  } catch {
    // Storage full or switched off: the report on screen still works.
  }
  changes.tell();
  return rows;
};

/**
 * Save what the server returned for a finished check. Running it twice with
 * the same id keeps one copy.
 * @param input what the person gave us: { type: "company" | "claim" | "pdf", text, length }
 */
export function saveLocalReport(
  report,
  storage = defaultStorage(),
  completedAt = report?.completed_at || report?.analyzedAt || new Date().toISOString(),
  input = null,
) {
  const jobId = report?.id || report?.job_id;
  const companyName = report?.company_name || report?.headline;
  if (!storage || !jobId || !companyName) return loadLocalHistory(storage);

  const row = {
    job_id: String(jobId),
    company_name: String(companyName),
    score: report.score ?? null,
    risk_level: report.risk_level || report.riskLevel || null,
    completed_at: completedAt,
    source: "local",
    report,
    input,
  };
  const next = [
    row,
    ...loadLocalHistory(storage).filter(existing => existing.job_id !== row.job_id),
  ].slice(0, LOCAL_HISTORY_LIMIT);

  return write(next, storage);
}

/** One saved report by its id, or null. */
export const findLocalReport = (id, storage = defaultStorage()) =>
  loadLocalHistory(storage).find(row => row.job_id === String(id)) || null;

export function deleteLocalReport(id, storage = defaultStorage()) {
  if (!storage) return [];
  return write(loadLocalHistory(storage).filter(row => row.job_id !== String(id)), storage);
}

/** Put back a row that was just deleted, at the place its date gives it. */
export function restoreLocalReport(row, storage = defaultStorage()) {
  if (!storage || !validRow(row)) return loadLocalHistory(storage);
  const others = loadLocalHistory(storage).filter(existing => existing.job_id !== row.job_id);
  const rows = [...others, row]
    .sort((a, b) => timeValue(b.completed_at) - timeValue(a.completed_at))
    .slice(0, LOCAL_HISTORY_LIMIT);
  return write(rows, storage);
}

/**
 * Merge backend summaries with browser snapshots by job_id, newest first.
 * A backend row owns persisted metadata/source; a matching browser snapshot
 * stays attached as an offline fallback for opening and comparison.
 */
export function mergeHistoryRows(remoteRows, localRows) {
  const merged = new Map();
  const locals = Array.isArray(localRows) ? localRows.filter(validRow) : [];
  const remotes = Array.isArray(remoteRows) ? remoteRows : [];

  locals.forEach(row => merged.set(row.job_id, row));
  remotes
    .filter(row => row && row.job_id && row.company_name)
    .forEach(row => {
      const local = merged.get(row.job_id);
      merged.set(row.job_id, {
        ...local,
        ...row,
        source: row.source === "relay" ? "relay" : "db",
        ...(local?.report ? { report: local.report } : {}),
      });
    });

  return [...merged.values()].sort(
    (a, b) => timeValue(b.completed_at) - timeValue(a.completed_at),
  );
}
