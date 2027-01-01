// The two cards: each name with its score, or what happened when there is no
// report to show.
import { useRef } from "react";
import { Link } from "../../router.jsx";
import { riskWord, TONES } from "../../lib/parts.js";
import { explainFailure } from "../../lib/failures.js";
import { Gauge } from "../Gauge.jsx";
import { StateMessage } from "../StateMessage.jsx";

/** Name, score and risk word are one link to the report. */
function ReportField({ report, name, about, from }) {
  const what = report.about?.what;
  const tone = report.level && !report.provisional ? TONES[report.level] : null;
  return (
    <Link className={`vs-field ${tone ?? ""}`} to={report.path} state={{ from }}>
      <span className="vs-name">{about && <span className="vh">{about} </span>}{name}<span className="vh">, </span></span>
      {what && <span className="vs-about">{what}<span className="vh">, </span></span>}
      {report.score === null ? <span className="vs-none">Not scored</span> : (
        <>
          <Gauge score={report.score} tone={tone}>
            <span className="score">{report.score}<span className="vh">, </span></span>
          </Gauge>
          <span className="vs-risk">
            <span className={tone ? "tag" : "tag plain"}>{riskWord(report.score)}{report.provisional && ", only a first impression"}</span>
          </span>
        </>
      )}
    </Link>
  );
}

function stateOf({ status, reason, company, details }) {
  if (status === "loading") return { title: "Loading the report…", role: "status" };
  if (status === "running") {
    return {
      title: company ? `${company} is still being checked.` : "This check is still running.",
      text: "There is no score yet.",
      retry: "Look again",
    };
  }
  if (status === "failed") {
    const failure = explainFailure(reason, company);
    return { title: failure.title, text: failure.text, details: failure.details };
  }
  if (status === "error") {
    return {
      title: "We couldn’t load this report.",
      text: "The service didn’t answer. The report itself may be fine.",
      retry: "Try again",
      details,
    };
  }
  return { title: "There is no report at this address.", text: "Pick another one above." };
}

/** A side without a report. Asking again takes the button away, so the focus moves to the field. */
function StateField({ answer }) {
  const field = useRef(null);
  const { title, role, text, retry, details } = stateOf(answer);
  function ask() {
    field.current.focus();
    answer.again();
  }
  return (
    <div className="vs-field none" ref={field} tabIndex={-1}>
      <StateMessage
        title={title}
        role={role}
        details={details}
        action={retry && <button className="quiet-btn" type="button" onClick={ask}>{retry}</button>}
      >
        {text && <p>{text}</p>}
      </StateMessage>
    </div>
  );
}

/**
 * @param sides   left and right: { report, name, about } or { answer } from useReport()
 * @param from    the address of this comparison, so a report leads back to it
 */
export function ScoreFields({ sides, from }) {
  return (
    <div className="vs-fields wrap">
      {sides.map((side, index) => (side.report
        ? <ReportField {...side} from={from} key={index} />
        : <StateField answer={side.answer} key={index} />))}
    </div>
  );
}
