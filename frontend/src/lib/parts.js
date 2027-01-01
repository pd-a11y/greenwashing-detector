// The five parts of the score, always in this order.
//
// The keys, names, limits and flag names are the ones in
// analysis/packs/greenwash/pack.json; packParity.test.jsx keeps the two in
// step. The three levels of each part put the scale in
// analysis/prompts/ into plain words.
import { inWords } from "./lists.js";

export const PART_MAX = 20;
export const SCORE_LIMITS = { low: 30, medium: 60 };
export const PART_LIMITS = { low: 6, medium: 12 };

export const PARTS = [
  {
    key: "specificity",
    name: "Unclear goals",
    flag: "Vague Claims",
    question: "Do the goals have a number and a date?",
    levels: [
      [0, "Clear targets with dates and steps on the way."],
      [10, "Goals without a timeline or a starting point."],
      [20, "Slogans only."],
    ],
  },
  {
    key: "data_consistency",
    name: "Facts that differ",
    flag: "Data Contradiction",
    question: "Do other sources say the same?",
    levels: [
      [0, "Claims match outside data."],
      [10, "Small gaps, or claims nobody can check."],
      [20, "Claims contradict verified data."],
    ],
  },
  {
    key: "third_party_certification",
    name: "No outside check",
    flag: "Lack of Certification",
    question: "Has someone independent checked it?",
    levels: [
      [0, "Several credible certifications."],
      [10, "One certification, or a weak one."],
      [20, "No independent check at all."],
    ],
  },
  {
    key: "negative_news",
    name: "Bad news",
    flag: "Negative News",
    question: "What do the news, the courts and campaigners say?",
    levels: [
      [0, "No critical coverage. A court case that the company won does not count."],
      [10, "Criticism without formal action."],
      [20, "An active investigation or a major scandal in the past 12 months."],
    ],
  },
  {
    key: "greenwashing_language",
    name: "Big words",
    flag: "Greenwashing Language",
    question: "Do the words promise more than the facts show?",
    levels: [
      [0, "Precise language backed by data."],
      [10, "Some vague words next to data."],
      [20, "Big words with no data behind them."],
    ],
  },
];

/** The worst score there is. */
export const SCORE_MAX = PARTS.length * PART_MAX;

export const TONES = { low: "ok", medium: "warn", high: "bad" };

const levelOf = (value, limits) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value <= limits.low) return "low";
  return value <= limits.medium ? "medium" : "high";
};

/** "low" | "medium" | "high", or null when there is no score. */
export const scoreLevel = score => levelOf(score, SCORE_LIMITS);
export const partLevel = score => levelOf(score, PART_LIMITS);

/** "High risk", or "Not scored" when there is no score. */
export function riskWord(score) {
  const level = scoreLevel(score);
  return level ? `${level[0].toUpperCase()}${level.slice(1)} risk` : "Not scored";
}


/** How the parts of a report relate to its score. Older reports can miss some. */
export function sumNote({ parts, addsUp }) {
  if (addsUp) return "The score is the sum of five parts.";
  const scored = parts.filter(part => part.score !== null);
  if (scored.length === 0) return "This report was stored without the scores of its parts.";
  const missing = parts.filter(part => part.score === null).map(part => part.name);
  const sum = scored.reduce((total, part) => total + part.score, 0);
  return `${inWords(missing)} ${missing.length > 1 ? "have" : "has"} no score. The other parts add up to ${sum}.`;
}
