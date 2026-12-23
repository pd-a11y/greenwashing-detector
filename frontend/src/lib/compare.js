// Two reports side by side: what each side is called, how the parts differ,
// and what can honestly be said about it. No DOM in here, so every sentence
// can be tested.
import { PARTS } from "./parts.js";
import { formatDateTime, formatDay } from "./dates.js";
import { inWords as and, upperFirst } from "./lists.js";
import { sameCompany } from "../watchlist.js";

const points = number => `${number} ${number === 1 ? "point" : "points"}`;
const sentences = (...all) => all.filter(Boolean).join(" ");

const timeOf = report => {
  const time = Date.parse(report.ranAt ?? "");
  return Number.isNaN(time) ? null : time;
};

/* ---------- who stands where, and under which name ---------- */

/**
 * `inText` is the name inside a sentence, `findings` the heading above its
 * findings. A name that is only a date also has `about`, for a screen reader.
 */
const side = (report, name, inText = name, findings = `What we found on ${name}`) =>
  ({ report, name, inText, findings });

const plainSide = (report, word) => side(report, upperFirst(word), `the ${word}`, `What we found in the ${word}`);

function twoChecks(earlier, later) {
  const oneDay = formatDay(earlier.ranAt) === formatDay(later.ranAt);
  const name = report => (oneDay ? formatDateTime(report.ranAt) : formatDay(report.ranAt));
  return {
    kind: "checks",
    title: `${later.company}, two checks`,
    sides: [
      { ...side(earlier, name(earlier), "the earlier check"), about: "Check of" },
      { ...side(later, name(later), "the later check"), about: "Check of" },
    ],
  };
}

/** The same company twice gets names that tell the two reports apart. */
function arrange(first, second) {
  if (!sameCompany(first.company, second.company)) {
    return {
      kind: "companies",
      title: `${first.company} and ${second.company}`,
      sides: [side(first, first.company), side(second, second.company)],
    };
  }
  if (first.kind !== second.kind) {
    const words = { sample: "example", live: "live check" };
    return {
      kind: "sample",
      title: `${first.company}, example and live check`,
      sides: [plainSide(first, words[first.kind]), plainSide(second, words[second.kind])],
    };
  }
  const times = [timeOf(first), timeOf(second)];
  if (times.includes(null)) {
    return {
      kind: "undated",
      title: `${first.company}, two reports`,
      sides: [plainSide(first, "first report"), plainSide(second, "second report")],
    };
  }
  return times[0] <= times[1] ? twoChecks(first, second) : twoChecks(second, first);
}

/* ---------- the five parts ---------- */

function compareParts([left, right]) {
  return PARTS.map(({ key, name }) => {
    const [a, b] = [left, right].map(({ report }) => {
      const { score, level } = report.parts.find(part => part.key === key);
      return { score, level };
    });
    const known = a.score !== null && b.score !== null;
    return {
      key,
      name,
      scores: [a, b],
      gap: known ? Math.abs(a.score - b.score) : null,
    };
  });
}

/* ---------- the conclusion ---------- */

/** Which parts can't be compared, and why. */
function leftOut(parts, sides) {
  const missing = parts.filter(part => part.gap === null);
  if (missing.length === 0) return "";
  const what = missing.length === parts.length
    ? "The five parts"
    : and(missing.map(part => `“${part.name}”`));
  const one = missing.length === 1;
  const without = sides.filter((_, index) => missing.some(part => part.scores[index].score === null));
  const why = without.length === 1
    ? `${without[0].inText} has no score for ${one ? "it" : "them"}`
    : "a score is missing";
  return `${what} ${one ? "is" : "are"} left out, because ${why}.`;
}

function conclude({ kind, sides }, parts) {
  const unscored = sides.filter(({ report }) => report.score === null);
  if (unscored.length > 0) {
    const who = upperFirst(and(unscored.map(({ inText }) => inText)));
    return `${who} ${unscored.length === 1 ? "was" : "were"} not scored, so there is nothing to compare.`;
  }
  const [left, right] = sides.map(({ report }) => report.score);
  const missing = leftOut(parts, sides);
  if (kind === "checks") {
    const change = right - left;
    return sentences(
      change === 0
        ? `The score stayed the same, ${right}.`
        : `The score went ${change > 0 ? "up" : "down"} ${points(Math.abs(change))}, from ${left} to ${right}.`,
      missing,
    );
  }
  // The better one is named first, and so is its number.
  const [low, high] = (left <= right ? sides : [...sides].reverse()).map(({ inText }) => inText);
  return sentences(
    left === right
      ? `${upperFirst(low)} and ${high} have the same score, ${left}.`
      : `${upperFirst(low)} has the lower ${kind === "companies" ? "risk" : "score"}: ${Math.min(left, right)} against ${Math.max(left, right)}.`,
    missing,
  );
}

/* ---------- when the difference may not be about the company ---------- */

// Every text that did not come from the company's own pages.
const GIVEN = { claim: "a pasted text", pdf: "an uploaded PDF", text: "a text it was given" };

/** What two checks of one company read, when that alone can move the score. */
function materialNote(sides) {
  const [earlier, later] = sides.map(({ report }) => report);
  const so = "so part of this change may come from that.";
  const previews = sides.filter(({ report }) => report.material === "previews");
  if (previews.length === 1) return `${upperFirst(previews[0].inText)} read only search previews, ${so}`;
  if (!earlier.material || !later.material) return null;
  const given = [earlier, later].map(report => GIVEN[report.material]);
  if (given[0] && given[1]) {
    if (!earlier.pasted || !later.pasted) {
      return "Each check read a text it was given. If the two texts differ, part of this change may come from that.";
    }
    return earlier.pasted === later.pasted ? null : `The two checks read different texts, ${so}`;
  }
  if (!given[0] && !given[1]) return null;
  const [first, second] = given.map(text => text || "the company’s own pages");
  return `The earlier check read ${first} and the later check read ${second}, ${so}`;
}

function cautionOf({ kind, sides }, parts) {
  const [left, right] = sides.map(({ report }) => report.score);
  const changed = left !== right || parts.some(part => part.gap > 0);
  if (left === null || right === null || !changed) return null;
  if (kind === "checks") return materialNote(sides);
  return kind === "sample"
    ? "The example was not made by a live check, so part of this difference may come from that."
    : null;
}

/* ---------- findings of two checks ---------- */

const topicOf = finding => finding.part || finding.title;

/** A note per finding, for the ones the other check doesn't have. Never "resolved": nobody checked that. */
function findingNotes({ kind, sides }) {
  if (kind !== "checks" || sides.some(({ report }) => report.score === null)) return [{}, {}];
  const topics = sides.map(({ report }) => new Set(report.findings.map(topicOf)));
  const words = ["Not raised in the later check.", "New in the later check."];
  return sides.map(({ report }, index) => Object.fromEntries(report.findings
    .filter(finding => !topics[1 - index].has(topicOf(finding)))
    .map(finding => [finding.n, words[index]])));
}

/**
 * Everything the Compare page says about two reports.
 *   kind        "companies", "checks" (one company twice), "sample" (a sample
 *               and a live check of one company) or "undated"
 *   title       for the heading
 *   sides       left and right: { report, name, inText, findings, notes }
 *   conclusion  one or two sentences
 *   caution     why part of the difference may not be about the company, or null
 *   parts       { key, name, scores: [left, right], gap }; no gap without two scores.
 *               Empty when there is nothing to compare.
 */
export function compareReports(first, second) {
  const pair = arrange(first, second);
  const parts = compareParts(pair.sides);
  const notes = findingNotes(pair);
  const comparable = pair.sides.every(({ report }) => report.score !== null) && parts.some(part => part.gap !== null);
  return {
    kind: pair.kind,
    title: pair.title,
    sides: pair.sides.map((item, index) => ({ ...item, notes: notes[index] })),
    conclusion: conclude(pair, parts),
    caution: cautionOf(pair, parts),
    parts: comparable ? parts : [],
  };
}
