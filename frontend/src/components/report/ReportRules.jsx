// "Laws and standards" of one report. An example names the rules of its
// findings. A live check has no such list, because an AI wrote its findings and
// nobody has matched them to a rule. It gets the rules of the five questions.
import { findingRows, partRows, RULES_CHECKED } from "../../lib/rules.js";
import { RuleRows } from "../Rules.jsx";

/** The list, and what stands before and after it, on the screen and on paper. */
export function rulesOf({ kind, company, findings }) {
  const isSample = kind === "sample";
  return {
    rows: isSample ? findingRows(findings) : partRows,
    intro: `This is not legal advice. These rules ask about the same things as our ${isSample ? "findings. Some of them are newer than the claims" : "five questions"}. We did not check whether ${company} broke any of them, and the score does not use them.`,
    note: `We compared these sentences with the official texts on ${RULES_CHECKED}.`,
  };
}

export function ReportRules({ report }) {
  const { rows, intro, note } = rulesOf(report);
  return (
    <>
      <p className="say">{intro}</p>
      <RuleRows rows={rows} />
      <p className="after-rows">{note}</p>
    </>
  );
}
