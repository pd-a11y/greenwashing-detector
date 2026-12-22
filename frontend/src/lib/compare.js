// Two reports side by side: what each side is called, how the parts differ,
// and what can honestly be said about it. No DOM in here, so every sentence
// can be tested.
import { PARTS } from "./parts.js";
import { formatDateTime, formatDay } from "./dates.js";
import { sameCompany } from "../watchlist.js";

const COUNTS = ["", "One more part has", "Two more parts have", "Three more parts have"];

const upperFirst = text => text.charAt(0).toUpperCase() + text.slice(1);
const points = number => `${number} ${number === 1 ? "point" : "points"}`;
const sentences = (...all) => all.filter(Boolean).join(" ");
const and = items => (items.length < 2
  ? items.join("")
  : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

const timeOf = report => {
  const time = Date.parse(report.ranAt ?? "");
  return Number.isNaN(time) ? null : time;
};

/* ---------- who stands where, and under which name ---------- */

/**
 * `inText` is the name inside a sentence, `findings` the heading above its
 * findings. A name that is only a date also has `about`, for a screen reader.
 */
const side = (report, name, inText = name, findings = `Findings on ${name}`) =>
  ({ report, name, inText, findings });

const plainSide = (report, word) => side(report, upperFirst(word), `the ${word}`, `Findings in the ${word}`);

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
    const words = { sample: "sample report", live: "live check" };
    return {
      kind: "sample",
      title: `${first.company}, sample report and live check`,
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

/** "+10", "−3" or "Equal". Two checks count from the earlier one, everything else from the left. */
function signed(left, right, kind) {
  const difference = kind === "checks" ? right - left : left - right;
  if (difference === 0) return "Equal";
  return difference > 0 ? `+${difference}` : `−${-difference}`;
}

function compareParts([left, right], kind) {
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
      difference: known ? signed(a.score, b.score, kind) : null,
    };
  });
}

/** What the sign in front of a difference means, when there is one. */
function plusNote({ kind, sides }, parts) {
  if (!parts.some(part => part.gap > 0)) return null;
  return kind === "checks" ? "A plus means the number went up." : `A plus means ${sides[0].inText} is higher.`;
}

/* ---------- the conclusion ---------- */

/** "The widest gap is critical news, 12 against 2." `order` says whose number comes first. */
function widestGap(parts, order) {
  const known = parts.filter(part => part.gap !== null);
  if (known.length === 0) return "";
  const width = Math.max(...known.map(part => part.gap));
  if (width === 0) {
    return known.length === parts.length ? "They are equal in every part." : "They are equal in every other part.";
  }
  const widest = known.filter(part => part.gap === width);
  const named = widest.slice(0, 2).map(part =>
    `${part.name.toLowerCase()}, ${order.map(index => part.scores[index].score).join(" against ")}`);
  if (named.length === 1) return `The widest gap is ${named[0]}.`;
  const others = widest.length - named.length;
  return sentences(
    `The widest gaps are ${named.join(", and ")}.`,
    others > 0 && `${COUNTS[others]} the same gap.`,
  );
}

/** Which parts can't be compared, and why. */
function leftOut(parts, sides) {
  const missing = parts.filter(part => part.gap === null);
  if (missing.length === 0) return "";
  const what = missing.length === parts.length
    ? "The five parts"
    : upperFirst(and(missing.map(part => part.name.toLowerCase())));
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
  // The higher score is named first, and its number comes first in the gap.
  const order = right > left ? [1, 0] : [0, 1];
  const [high, low] = order.map(index => sides[index].inText);
  return sentences(
    left === right
      ? `${upperFirst(high)} and ${low} have the same score, ${left}.`
      : `${upperFirst(high)} scores ${points(Math.abs(left - right))} higher than ${low}.`,
    missing,
    widestGap(parts, order),
  );
}

/* ---------- when the difference may not be about the company ---------- */

// Every text that did not come from the company's own page.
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
  const [first, second] = given.map(text => text || "the company’s page");
  return `The earlier check read ${first} and the later check read ${second}, ${so}`;
}

function cautionOf({ kind, sides }, parts) {
  const [left, right] = sides.map(({ report }) => report.score);
  const changed = left !== right || parts.some(part => part.gap > 0);
  if (left === null || right === null || !changed) return null;
  if (kind === "checks") return materialNote(sides);
  return kind === "sample"
    ? "The sample report was set from its linked sources, not by a live check, so part of this difference may come from that."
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
 *   parts       { key, name, scores: [left, right], gap, difference }; both null without two scores.
 *               Empty when there is nothing to compare.
 *   plus        what a plus in front of a difference means, or null
 */
export function compareReports(first, second) {
  const pair = arrange(first, second);
  const parts = compareParts(pair.sides, pair.kind);
  const notes = findingNotes(pair);
  const comparable = pair.sides.every(({ report }) => report.score !== null) && parts.some(part => part.gap !== null);
  return {
    kind: pair.kind,
    title: pair.title,
    sides: pair.sides.map((item, index) => ({ ...item, notes: notes[index] })),
    conclusion: conclude(pair, parts),
    caution: cautionOf(pair, parts),
    parts: comparable ? parts : [],
    plus: plusNote(pair, parts),
  };
}
