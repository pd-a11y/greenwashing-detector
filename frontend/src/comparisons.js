// The pairs of reports that were compared last, kept in this browser only.
//
// A pair is two ids. The reports themselves are elsewhere: samples come with
// the site, finished checks are in localHistory.js.
import { browserStorage, storedChanges } from "./lib/stored.js";

const KEY = "gwd.comparisons";
// The Compare page lists five, without the one that is open.
const LIMIT = 6;
// Changing both sides of a comparison leads through a pair nobody wanted.
const PASSING = 5_000;
const changes = storedChanges(KEY);

/** Run a function whenever the list changes, here or in another tab. */
export const onComparisonsChange = changes.listen;

const isPair = pair => Array.isArray(pair) && pair.length === 2 && pair[0] !== pair[1] &&
  pair.every(id => typeof id === "string" && id !== "");

/** The same two reports, whichever stands on the left. */
export const samePair = (one, other) => one.every(id => other.includes(id));

/** Newest first. */
export function loadComparisons(storage = browserStorage()) {
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter(isPair).slice(0, LIMIT) : [];
  } catch {
    return [];
  }
}

export function saveComparisons(pairs, storage = browserStorage()) {
  if (!storage) return;
  try {
    storage.setItem(KEY, JSON.stringify(pairs.slice(0, LIMIT)));
  } catch {
    // Storage full or switched off: the comparison on screen still works.
  }
  changes.tell();
}

let before = null;

/** Puts the pair on screen in front. */
export function rememberPair(pair, storage = browserStorage(), now = Date.now()) {
  const pairs = loadComparisons(storage);
  if (pairs[0]?.every((id, side) => id === pair[side])) return;
  before = { pairs, until: now + PASSING };
  saveComparisons([pair, ...pairs.filter(other => !samePair(other, pair))], storage);
}

/** One side is about to change. A pair that was on screen for a moment only is taken back. */
export function changePair(storage = browserStorage(), now = Date.now()) {
  if (before && now < before.until) saveComparisons(before.pairs, storage);
  before = null;
}
