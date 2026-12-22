// A check that ended without a score: why, and what can be done now.
import { explainFailure } from "../../lib/failures.js";
import { Link } from "../../router.jsx";
import { StateMessage } from "../StateMessage.jsx";

/** @param can what the page can do: { paste, edit, again, startOver } */
export function RunFailed({ run, can }) {
  const { company, input, end } = run;
  const { title, text, next, alsoAgain, details } = explainFailure(end.reason, company, input.type);
  const steps = {
    paste: ["Paste the text", can.paste],
    // A PDF can't be edited here, but the right passage of it can be pasted.
    edit: input.type === "pdf" ? ["Paste the text", can.paste] : ["Edit the text", can.edit],
    again: ["Try again", can.again],
  };
  const button = (look, [label, run]) => <button className={look} type="button" onClick={run}>{label}</button>;
  return (
    <section className="page-head wrap">
      <StateMessage
        as="h1"
        title={title}
        details={details}
        action={next === "later"
          ? <Link className="btn" to="/reports">See the sample reports</Link>
          : button("btn", steps[next])}
        other={<>{alsoAgain && button("quiet-btn tap", steps.again)}{button("quiet-btn tap", ["Start over", can.startOver])}</>}
      >
        <p>{text}</p>
      </StateMessage>
    </section>
  );
}
