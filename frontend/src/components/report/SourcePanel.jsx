// One source, next to the report on a wide screen and over it on a phone.
import { useEffect, useRef, useState } from "react";
import { STANCES, VERDICTS } from "../../lib/verdicts.js";
import { PART_MAX } from "../../lib/parts.js";
import { sourceCitation } from "../../lib/report.js";
import { copyText } from "../../lib/copy.js";
import { notice } from "../../notice.js";
import { WordNotes } from "../WordNotes.jsx";
import { Words } from "./Findings.jsx";

/** The claim or part this source belongs to, and how it relates to it. */
function Use({ use, report }) {
  const stance = STANCES[use.stance];
  let head;
  let body;
  if (use.finding) {
    const finding = report.findings[use.finding - 1];
    head = `Finding ${use.finding}. ${finding.claim.when}`;
    body = <Words {...finding.claim} tone={VERDICTS[finding.verdict].tone} />;
  } else {
    const part = report.parts.find(item => item.key === use.part);
    head = `${part.name}, ${part.score} of ${PART_MAX}`;
    body = part.reason;
  }
  return (
    <div className="p-use">
      <p className="when">{head}</p>
      <p className="p-claim">{body}</p>
      {stance && <p className="p-rel"><b className={`tag ${stance.tone}`}>{stance.word}</b></p>}
    </div>
  );
}

function Weight({ source }) {
  const { weight } = source;
  if (!weight) return null;
  return (
    <details className="p-weight">
      <summary>How strong this source is</summary>
      <table>
        <tbody>
          {weight.rows.map(row => (
            <tr key={row.name}><th scope="row">{row.name}</th><td>{row.value}</td><td>× {row.share}</td></tr>
          ))}
          {weight.sum && <tr><th scope="row">Sum</th><td>{weight.sum}</td><td /></tr>}
          <tr><th scope="row">Weight</th><td><b>{weight.total}</b></td><td /></tr>
        </tbody>
      </table>
      {weight.rule && <p>{weight.rule}</p>}
      <p className="p-small">The weight shows how strong a source is. It does not change the score.</p>
    </details>
  );
}

/** @param explain gives the hard words of a text that were not explained in the report, see newWords() */
export function SourcePanel({ report, n, finding, modal, explain = () => [], onStep, onClose }) {
  const panel = useRef(null);
  const closeButton = useRef(null);
  const [copied, setCopied] = useState(false);
  const source = report.sources[n - 1];

  useEffect(() => { closeButton.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { panel.current.scrollTop = 0; }, [n]);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    const done = await copyText(sourceCitation(source));
    setCopied(done);
    notice(done ? "Citation copied." : "Copying did not work. Select the text instead.");
  }

  // The finding the reader came from is listed first.
  const uses = [...source.uses].sort((a, b) =>
    Number(b.finding === finding && finding !== null) - Number(a.finding === finding && finding !== null));
  const last = report.sources.length;

  return (
    <aside
      className="panel"
      id="panel"
      role="dialog"
      aria-modal={modal}
      aria-labelledby="panel-count panel-title"
      ref={panel}
    >
      <div className="p-top">
        <p id="panel-count">Source {n} of {last}</p>
        <button className="quiet-btn" type="button" id="panel-close" ref={closeButton} onClick={onClose}>Close</button>
      </div>
      <div className="p-body">
        {uses.map(use => <Use use={use} report={report} key={`${use.finding}-${use.part}`} />)}
        <div className="p-says">
          <h2 id="panel-title">{source.title}</h2>
          {source.says && <p>{source.isExcerpt ? `“${source.says}”` : source.says}</p>}
          <WordNotes words={explain(source.says)} />
        </div>
        <div className="p-pub">
          {source.publisher && <p>{source.publisher}</p>}
          <p>{source.date || "No date"}</p>
          {source.href
            ? <p><a className="tap" href={source.href} target="_blank" rel="noopener noreferrer">Open the original<span className="vh"> in a new tab</span></a></p>
            : <p className="p-small">No link was stored for this source.</p>}
        </div>
        <Weight source={source} />
      </div>
      <div className="p-foot">
        <button className="btn" type="button" aria-disabled={n === 1 ? "true" : undefined} onClick={() => n > 1 && onStep(n - 1)}>Previous</button>
        <button className="btn" type="button" aria-disabled={n === last ? "true" : undefined} onClick={() => n < last && onStep(n + 1)}>Next</button>
        <button className="quiet-btn" type="button" onClick={copy}>{copied ? "Copied" : "Copy citation"}</button>
      </div>
    </aside>
  );
}
