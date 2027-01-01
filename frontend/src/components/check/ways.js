// The three ways to start a check. Home and the Check page both offer them,
// and the address says which one is open, such as /?with=claim.
import { notice } from "../../notice.js";
import { runUnderWay, startRun } from "../../lib/checkRun.js";

export const WAYS = [
  { type: "company", label: "Company name" },
  { type: "claim", label: "Paste a text" },
  { type: "pdf", label: "Upload a PDF" },
];

export const wayOf = search => {
  const asked = new URLSearchParams(search).get("with");
  return WAYS.find(({ type }) => type === asked) || WAYS[0];
};

/** @param page "/" or "/check" */
export const wayAddress = (page, type) => (type === WAYS[0].type ? page : `${page}?with=${type}`);

/** Starts a check, unless another one is still running: only one goes at a time. */
export function beginCheck(company, input) {
  const first = runUnderWay();
  if (!first) startRun(company, input);
  else if (first.company !== company || first.input.type !== input.type) {
    notice(`One check at a time. ${first.company} is still being checked.`);
  }
}
