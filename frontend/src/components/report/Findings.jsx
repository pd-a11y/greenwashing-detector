// The findings: what the company says next to what the record shows.
import { useState } from "react";
import { opening } from "../../lib/limits.js";
import { TONES } from "../../lib/parts.js";
import { VERDICTS } from "../../lib/verdicts.js";
import { SourceLinks } from "./SourceLinks.jsx";

/** The words of a claim or record, with the phrase that matters marked. */
export function Words({ text, mark, isQuote, tone }) {
  const at = mark ? text.indexOf(mark) : -1;
  return (
    <>
      {isQuote && "“"}
      {at < 0 ? text : (
        <>
          {text.slice(0, at)}
          <mark className={`stroke ${tone}`}>{mark}</mark>
          {text.slice(at + mark.length)}
        </>
      )}
      {isQuote && "”"}
    </>
  );
}

function Side({ side, report, finding, tone, kind }) {
  return (
    <div className={`side ${kind}`}>
      <p className="when">{side.when}</p>
      <p className="words"><Words {...side} tone={tone} /></p>
      <SourceLinks report={report} numbers={side.sources} finding={finding} />
    </div>
  );
}

function Strip({ tone, word, n }) {
  return (
    <h3 className={`call ${tone}`}>
      <span>{word}</span>
      <span className="no">Finding {n}</span>
    </h3>
  );
}

/** A finding that pairs a claim with the record. */
function PairFinding({ finding, report }) {
  const verdict = VERDICTS[finding.verdict];
  return (
    <>
      <Strip tone={verdict.tone} word={verdict.word} n={finding.n} />
      <div className="cols">
        <Side side={finding.claim} report={report} finding={finding.n} tone={verdict.tone} kind="claim" />
        <Side side={finding.record} report={report} finding={finding.n} tone={verdict.tone} kind="record" />
      </div>
    </>
  );
}

/** A finding from a live check: the model's own sentence, and what it names as its source. */
function NoteFinding({ finding, report }) {
  const word = finding.level ? `${finding.title}, ${finding.level}` : finding.title;
  return (
    <>
      <Strip tone={finding.level ? TONES[finding.level] : "bare"} word={word} n={finding.n} />
      <div className="cols one">
        <div className="side">
          <p className="words">{finding.text}</p>
          <SourceLinks report={report} numbers={finding.sources} finding={finding.n} />
          {finding.named.length > 0 && (
            <p className="named-source">Source named by the model: {finding.named.join("; ")}</p>
          )}
        </div>
      </div>
    </>
  );
}

export function Finding({ finding, report }) {
  return finding.type === "pair"
    ? <PairFinding finding={finding} report={report} />
    : <NoteFinding finding={finding} report={report} />;
}

/** Quotation marks around a text, unless it brings its own. */
export const quoted = text => (/["“”„«»]/.test(text) ? text : `“${text}”`);

const FOLDED = 600;

/** What someone pasted. A long text is folded, so the findings stay near the top. */
function Pasted({ text }) {
  const [open, setOpen] = useState(false);
  const isLong = text.length > FOLDED;
  return (
    <div className={isLong ? "pasted long" : "pasted"}>
      <p className="when">You pasted this</p>
      <blockquote className="words">{quoted(open ? text : opening(text, FOLDED))}</blockquote>
      {isLong && (
        <button className="quiet-btn tap" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Show all of it"}
        </button>
      )}
    </div>
  );
}

export function Findings({ report }) {
  const paired = report.kind === "sample";
  if (report.findings.length === 0 && !report.pasted) {
    return (
      <section className="findings wrap" id="findings">
        <h2>Findings</h2>
        <p className="say findings-none">
          We found nothing to question in what we read. That doesn’t prove the claims are true.
        </p>
        {report.sources.length > 0 && <p><a className="tap" href="#sources">See the sources</a></p>}
      </section>
    );
  }
  return (
    <section className="findings wrap" id="findings">
      <h2>{paired ? `What ${report.company} says, and what the record shows` : "What this check found"}</h2>
      {report.pasted && <Pasted text={report.pasted} />}
      {report.findings.length > 0 ? (
        <ol className="pairs" role="list">
          {report.findings.map(finding => (
            <li className="pair" id={`finding-${finding.n}`} key={finding.n}>
              <Finding finding={finding} report={report} />
            </li>
          ))}
        </ol>
      ) : (
        <p className="say findings-none">
          We found nothing to question in this text. That doesn’t prove the claim is true.
        </p>
      )}
    </section>
  );
}
