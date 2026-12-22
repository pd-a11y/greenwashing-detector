// The findings of two reports in full: side by side, on a phone one report
// after the other.
import { Fragment } from "react";
import { Finding } from "../report/Findings.jsx";

const NONE = "We found nothing to question. That doesn’t prove the claims are true.";

export function BothFindings({ sides }) {
  return (
    <div className="vs-findings">
      {sides.map(({ report, findings, notes }, index) => (
        <Fragment key={index}>
          <h4>{findings}</h4>
          {report.findings.length === 0 ? <p className="say">{NONE}</p> : (
            <ol className="pairs" role="list">
              {report.findings.map(finding => (
                <li key={finding.n}>
                  <Finding finding={finding} report={report} as="h5" />
                  {notes[finding.n] && <p className="vs-note">{notes[finding.n]}</p>}
                </li>
              ))}
            </ol>
          )}
        </Fragment>
      ))}
    </div>
  );
}
