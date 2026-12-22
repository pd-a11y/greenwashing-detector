// Watched companies, kept in this browser only.
//
// Watching is about the company, not one report: the name counts, without
// regard to spaces around it or capitals. What is stored is the report it was
// watched from, so a later report can be compared with it.
import { browserStorage, storedChanges } from "./lib/stored.js";

const KEY = "gwd.watchlist";
const changes = storedChanges(KEY);

/** Run a function whenever the list changes, here or in another tab. */
export const onWatchlistChange = changes.listen;

const norm = (name) => (name || "").trim().toLowerCase();
export const sameCompany = (a, b) => norm(a) === norm(b) && norm(a) !== "";

const isEntry = entry => typeof entry?.company_name === "string" && norm(entry.company_name) !== "";

export function loadWatchlist(storage = browserStorage()) {
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  } catch {
    return [];
  }
}

export function saveWatchlist(list, storage = browserStorage()) {
  if (!storage) return list;
  try {
    storage.setItem(KEY, JSON.stringify(list));
  } catch {
    // quota / privacy mode — the in-memory list still works this session
  }
  changes.tell();
  return list;
}

/** What to remember about the report a company is watched from. */
export function watchSnapshot(report) {
  return {
    company_name: report.company,
    job_id:       report.id,
    score:        report.score,
    completed_at: report.ranAt || null,
    watched_at:   new Date().toISOString(),
  };
}

export function isWatched(list, name) {
  return (list || []).some(w => sameCompany(w.company_name, name));
}

export function toggleWatch(list, snap) {
  const current = Array.isArray(list) ? list : [];
  if (isWatched(current, snap.company_name)) {
    return current.filter(w => !sameCompany(w.company_name, snap.company_name));
  }
  return [...current, snap];
}

/**
 * What changed since the report a company was watched from. `rows` are newest
 * first.
 *   no_new   there is no newer report
 *   same     a newer report has the same score
 *   changed  delta is the newer score minus the old one; above 0 is worse
 *   unknown  a newer report exists, but one of the two has no score
 */
export function watchDelta(entry, rows) {
  const latest = (rows || []).find(r => sameCompany(r.company_name, entry.company_name)) || null;
  if (!latest || latest.job_id === entry.job_id) {
    return { status: "no_new", delta: 0, latest };
  }
  if (typeof latest.score !== "number" || typeof entry.score !== "number") {
    return { status: "unknown", delta: null, latest };
  }
  const delta = latest.score - entry.score;
  return { status: delta === 0 ? "same" : "changed", delta, latest };
}
