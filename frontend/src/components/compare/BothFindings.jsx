// The findings of two reports in full: side by side, on a phone one report
// after the other.
import { Fragment } from "react";
import { Finding } from "../report/Findings.jsx";

const NONE = "This report has no findings. That doesn’t prove the claims are true.";

export function BothFindings({ sides }) {
  return (
    <section className="vs-findings wrap">
      {sides.map(({ report, findings, notes }, index) => (
        <Fragment key={index}>
          <h2>{findings}</h2>
          {report.findings.length === 0 ? <p className="say">{NONE}</p> : (
            <ol className="pairs" role="list">
              {report.findings.map(finding => (
                <li key={finding.n}>
                  <Finding finding={finding} report={report} />
                  {notes[finding.n] && <p className="vs-note">{notes[finding.n]}</p>}
                </li>
              ))}
            </ol>
          )}
        </Fragment>
      ))}
    </section>
  );
}
