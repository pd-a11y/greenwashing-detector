// /reports/bp and the other samples, and /reports/{id} for a check someone ran.
import { useLayoutEffect, useRef } from "react";
import { Link } from "../router.jsx";
import { LIVE_CHECKS } from "../config.js";
import { explainFailure } from "../lib/failures.js";
import { focusHeading } from "../lib/focusHeading.js";
import { useReport } from "../lib/useReport.js";
import { useTitle } from "../lib/useTitle.js";
import { Page } from "../components/Shell.jsx";
import { StateMessage } from "../components/StateMessage.jsx";
import { ReportView } from "../components/report/ReportView.jsx";
import { WatchButton } from "../components/report/WatchButton.jsx";

const seeSamples = <Link className="tap" to="/reports">See the sample reports</Link>;

/** Everything a report address can show when there is no report to show. */
function NoReport({ status, reason, company, inputType, details, again }) {
  if (status === "loading") return <StateMessage as="h1" title="Loading the report…" role="status" />;
  if (status === "running") {
    return (
      <StateMessage
        as="h1"
        title={company ? `${company} is still being checked.` : "This check is still running."}
        action={<button className="btn" type="button" onClick={again}>Look again</button>}
        other={seeSamples}
      >
        <p>There is no score yet.</p>
      </StateMessage>
    );
  }
  if (status === "failed") {
    const failure = explainFailure(reason, company, inputType);
    return (
      <StateMessage
        as="h1"
        title={failure.title}
        action={<Link className="btn" to="/check">Start a new check</Link>}
        other={seeSamples}
        details={failure.details}
      >
        <p>{failure.text}</p>
      </StateMessage>
    );
  }
  if (status === "error") {
    return (
      <StateMessage
        as="h1"
        title="We couldn’t load this report."
        action={<button className="btn" type="button" onClick={again}>Try again</button>}
        other={seeSamples}
        details={details}
      >
        <p>The service didn’t answer. The report itself may be fine.</p>
      </StateMessage>
    );
  }
  return (
    <StateMessage
      as="h1"
      title="There is no report at this address."
      action={<Link className="btn" to="/reports">See the sample reports</Link>}
      other={<Link className="tap" to="/">Go to the home page</Link>}
    >
      <p>
        {LIVE_CHECKS
          ? "It may have been deleted, or the address is incomplete."
          : "It isn’t one of the five sample reports, and new checks are switched off on this site."}
      </p>
    </StateMessage>
  );
}

const titleOf = ({ status, report }) => {
  if (status !== "ready") return "Report | GreenCheck";
  return report.score === null
    ? `${report.company}, not scored | GreenCheck`
    : `${report.company}, ${report.score}, ${report.level} risk | GreenCheck`;
};

export function ReportPage({ id }) {
  const answer = useReport(id);
  const hasAsked = useRef(false);
  useTitle(titleOf(answer));

  function again() {
    hasAsked.current = true;
    answer.again();
  }

  // The button that asked is gone with the page it was on.
  useLayoutEffect(() => { if (hasAsked.current) focusHeading(); }, [answer.status]);

  if (answer.status === "ready") {
    const { report } = answer;
    return (
      <ReportView
        report={report}
        key={report.id}
        actions={report.kind === "live" ? <WatchButton report={report} /> : null}
      />
    );
  }
  return <Page><section className="page-head wrap"><NoReport {...answer} again={again} /></section></Page>;
}
