// The work log of a running check: its steps, and what the server has said
// about each. The server doesn't announce that a step begins. It sends an
// event when something is done, so a step is ticked by its own event or by one
// of a later step, and the first one without a tick is the one it is at.
import { TEXT_LIMIT, thousands } from "../../lib/limits.js";
import { inWords } from "../../lib/lists.js";
import { modelName } from "../../lib/models.js";
import { bySite } from "../../utils.js";

/** "4 articles found", or null when the server didn't send the number. */
const counted = (number, thing, done) =>
  (Number.isFinite(number) ? `${thousands(number)} ${thing}${number === 1 ? "" : "s"} ${done}` : null);

const FIND = {
  name: "Find the company’s page",
  doneBy: { page_found: ({ pages }) => inWords(bySite(pages).map(site => site.name)) || null },
};
const READ = {
  name: "Read it",
  doneBy: { page_found: ({ chars }) => counted(chars, "character", "read") },
};
const readGiven = name => ({
  name,
  doneBy: {
    manual_content: ({ chars }, { type, length }) => (type === "claim" && length > TEXT_LIMIT
      ? `The first ${thousands(TEXT_LIMIT)} of ${thousands(length)} characters read`
      : counted(chars, "character", "read")),
  },
});
const TOPIC = {
  name: "Make sure it is about the environment",
  doneBy: { relevance_checked: ({ signals }) => counted(signals, "word", "about the environment found") },
};
const NEWS = {
  name: "Collect news",
  doneBy: {
    sources_found: ({ sources }) => (sources === 0 ? "No articles found" : counted(sources, "article", "found")),
  },
};
const SCORE = {
  name: "Score the five parts",
  doneBy: { model_used: ({ model }) => (model ? `Scored by ${modelName(model)}` : null) },
};

const STEPS = {
  company: [FIND, READ, TOPIC, NEWS, SCORE],
  claim: [readGiven("Read your text"), TOPIC, NEWS, SCORE],
  pdf: [readGiven("Read your file"), TOPIC, NEWS, SCORE],
};

/** @returns [{ name, found, state: "done" | "now" | "waiting" }] */
export function workLog({ id, input, events }) {
  const steps = STEPS[input.type].map(({ name, doneBy }) => {
    const event = events.findLast(item => Object.hasOwn(doneBy, item?.name));
    return { name, event, found: event && doneBy[event.name]?.(event.data || {}, input) };
  });
  const done = steps.findLastIndex(step => step.event) + 1;
  return steps.map(({ name, found }, index) => {
    // Until the server has taken the check, nothing has begun.
    const isNow = index === done && id;
    return { name, found: found || null, state: index < done ? "done" : isNow ? "now" : "waiting" };
  });
}
