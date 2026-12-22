// The rules that belong to each of the five parts, with a link to the official text.
import { partRows, RULES_CHECKED } from "../../lib/rules.js";
import { RuleRows } from "../Rules.jsx";

export function RelatedRules() {
  return (
    <>
      <p className="say">
        This is not legal advice. These rules ask about the same things as our five questions. The
        score does not use them. In the examples, most findings name the rule that a reviewer would
        look at next.
      </p>
      <RuleRows rows={partRows} />
      <p className="after-rows">We compared these sentences with the official texts on {RULES_CHECKED}.</p>
    </>
  );
}
