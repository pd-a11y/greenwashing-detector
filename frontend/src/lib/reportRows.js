// The rows of the Reports page: the samples, what this browser saved, and what
// the server lists. Also which rows the address picks, and what changed for
// the companies someone watches.
import { SAMPLES } from "./samples.js";
import { liveReport } from "./report.js";
import { scoreLevel } from "./parts.js";
import { formatDateTime, formatDay } from "./dates.js";
import { sameCompany, watchDelta } from "../watchlist.js";

const timeOf = value => Date.parse(value ?? "") || 0;
const newestFirst = (a, b) => b.time - a.time;

/** One row for a report that is at hand in full. `time` is null for a sample. */
export const rowOf = (report, ranAt = report.ranAt) => ({
  id: report.id,
  path: report.path,
  company: report.company,
  score: report.score,
  level: report.level,
  parts: report.parts,
  provisional: report.provisional,
  time: report.kind === "sample" ? null : timeOf(ranAt),
  when: report.kind === "sample"
    ? report.date && `Facts checked ${report.date}`
    : formatDateTime(ranAt),
});

export const sampleRows = () => SAMPLES.map(report => rowOf(report));

/** @param history what loadLocalHistory() returned */
export const savedRows = history => history
  .map(item => {
    const report = liveReport(item.report, item.input);
    return report && rowOf(report, report.ranAt || item.completed_at);
  })
  .filter(Boolean)
  .sort(newestFirst);

/** @param results what getHistory() returned: no parts, so there is no small bar */
export function serverRows(results, saved) {
  const here = new Set(saved.map(row => row.id));
  return results
    .filter(item => item?.job_id && item.company_name && !here.has(String(item.job_id)))
    .map(item => {
      const level = scoreLevel(item.score);
      return {
        id: String(item.job_id),
        path: `/reports/${encodeURIComponent(item.job_id)}`,
        company: String(item.company_name).trim(),
        score: level ? item.score : null,
        level,
        parts: [],
        provisional: level !== null && item.provisional === true,
        time: timeOf(item.completed_at),
        when: formatDateTime(item.completed_at),
      };
    })
    .sort(newestFirst);
}

/* ---------- picking two ---------- */

/** The ids in /reports?pick=bp,patagonia, the one picked first in front. */
export const pickedIds = search =>
  [...new Set((new URLSearchParams(search).get("pick") || "").split(",").filter(Boolean))].slice(-2);

/** Two at most: a third takes the place of the one picked first. */
export const togglePick = (picked, id) => (picked.includes(id)
  ? picked.filter(other => other !== id)
  : [...picked, id].slice(-2));

export const reportsAddress = picked =>
  (picked.length ? `/reports?pick=${picked.map(encodeURIComponent).join(",")}` : "/reports");

export const compareAddress = (a, b) =>
  `/compare?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`;

const FIRST_PAIR = ["bp", "patagonia"];

/** The two ids in /compare?a=bp&b=patagonia. A side that is missing gets one of the pair compared last. */
export function comparedIds(search, last = FIRST_PAIR) {
  const query = new URLSearchParams(search);
  const given = [query.get("a"), query.get("b")];
  return given.map((id, index) => id || (given[1 - index] === last[index] ? last[1 - index] : last[index]));
}

/** Whether the address names both reports itself. */
export function namesBoth(search) {
  const query = new URLSearchParams(search);
  return Boolean(query.get("a") && query.get("b"));
}

/** "BP and Patagonia", or "Example Energy, two reports". */
export const pickedNames = ([a, b]) => {
  if (!b) return a.company;
  return sameCompany(a.company, b.company) ? `${a.company}, two reports` : `${a.company} and ${b.company}`;
};

/* ---------- watched companies ---------- */

function changeText({ status, delta }, since) {
  if (status === "changed") return `${delta > 0 ? "Up" : "Down"} ${Math.abs(delta)} since ${since}`;
  if (status === "same") return `Same score since ${since}`;
  if (status === "unknown") return `Checked again since ${since}, but there are no two scores to compare`;
  return `No newer check since ${since}`;
}

/**
 * For every watched company: what changed, and its newest row, or null when
 * no list has one. A report that is older than the one it is watched from is
 * no news, so it doesn't count as a newer check.
 */
export function watchNotes(watchlist, rows) {
  const sorted = [...rows].sort(newestFirst)
    .map(row => ({ row, job_id: row.id, company_name: row.company, score: row.score }));
  return watchlist.filter(entry => entry?.company_name).map(entry => {
    const start = entry.completed_at || entry.watched_at;
    const ofCompany = sorted.filter(item => sameCompany(item.company_name, entry.company_name));
    const change = watchDelta(entry, ofCompany.filter(item =>
      item.job_id === entry.job_id || item.row.time >= timeOf(start)));
    return {
      entry,
      row: ofCompany[0]?.row ?? null,
      text: changeText(change, formatDay(start) ?? "you started watching"),
    };
  });
}

/* ---------- the two lists on the Compare page ---------- */

/**
 * "BP, 74" for a sample, "Example Energy, 52, 22 December 2026" for a check,
 * with the time when two checks would look the same.
 */
export function rowOptions(rows) {
  const label = (row, date) => [row.company, row.score ?? "not scored", date].filter(value => value !== null).join(", ");
  const short = rows.map(row => label(row, row.time === null ? null : row.when && row.when.split(",")[0]));
  return rows.map((row, index) => ({
    id: row.id,
    label: short.filter(text => text === short[index]).length > 1 ? label(row, row.when) : short[index],
  }));
}

/**
 * The pairs that can still be opened: both reports are among the rows.
 * Two pairs with the same name are told apart by score and date.
 */
export function pairOptions(pairs, rows) {
  const options = rowOptions(rows);
  const found = pairs
    .map(ids => ids.map(id => rows.findIndex(row => row.id === id)))
    .filter(places => !places.includes(-1));
  const names = found.map(places => pickedNames(places.map(place => rows[place])));
  return found.map((places, index) => ({
    ids: places.map(place => rows[place].id),
    label: names.filter(name => name === names[index]).length > 1
      ? places.map(place => options[place].label).join(" and ")
      : names[index],
  }));
}
