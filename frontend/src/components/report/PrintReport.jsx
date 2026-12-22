// The paper version of a report: verdict, parts and findings first, then the
// sources. It is always on the page and only shows when printing (print.css),
// so "Save as PDF" and the browser's own print command give the same pages.
import { opening, thousands } from "../../lib/limits.js";
import { PARTS, PART_MAX, SCORE_LIMITS, sumNote, TONES } from "../../lib/parts.js";
import { citationOf } from "../../lib/report.js";
import { VERDICTS } from "../../lib/verdicts.js";
import { quoted, Words } from "./Findings.jsx";

const SCORE_MAX = PARTS.length * PART_MAX;
const LONGEST_QUOTE = 900;
const inWords = new Intl.ListFormat("en-GB");

/** "Source 1", "Sources 2, 3 and 4", or null when there are none. */
const sourceNumbers = numbers => (numbers.length === 0 ? null
  : `${numbers.length > 1 ? "Sources" : "Source"} ${inWords.format(numbers.map(String))}`);

/**
 * Text as a CSS string. Everything but plain letters and digits is written as
 * a code, so no company name can end the string and add rules of its own.
 */
const cssString = text =>
  `"${text.replace(/[^A-Za-z0-9]/gu, char => `\\${char.codePointAt(0).toString(16)} `)}"`;

/** Where a sentence comes from, set right after it. */
const Origin = ({ children }) => children && <> <span className="pr-origin">{children}</span></>;

/** What stands in the margins of every page. */
function Margins({ report }) {
  const about = [report.company, report.date].filter(Boolean).join(", ");
  return (
    <style>
      {`@page {
        @top-left { content: "GreenCheck risk report"; }
        @top-right { content: ${cssString(about)}; }
        @bottom-left { content: "Automated screening to support a human review. Not legal advice."; }
      }`}
    </style>
  );
}

function Verdict({ report }) {
  const { score, level, verdict, provisional } = report;
  return (
    <header className="pr-top">
      {score === null
        ? <p className="pr-score none">Not scored</p>
        : <p className={`pr-score${provisional ? " outline" : ""}`}>{score} <span>of {SCORE_MAX}</span></p>}
      <div>
        {/* Not an h1: on screen the page has one already. */}
        <p className="pr-title" role="heading" aria-level={1}>
          {level ? `${report.company}, ${level} risk of greenwashing` : report.company}
        </p>
        {provisional && (
          <p className="pr-verdict">
            Provisional. No outside sources found. This score rests only on the company’s own words,
            so treat it as a first read.
          </p>
        )}
        {verdict && <p className={provisional || verdict.length > 180 ? "pr-summary" : "pr-verdict"}>{verdict}</p>}
        <p className="pr-label pr-even">{report.label}</p>
      </div>
    </header>
  );
}

/**
 * The score as one bar, drawn with lines and numbers so it needs no colour.
 * A part with one point is too narrow for its number, which the list has too.
 */
function Bar({ parts }) {
  const scored = parts.filter(part => part.score > 0);
  if (scored.length === 0) return null;
  return (
    <div className="pr-bar" aria-hidden="true">
      <div className="pr-track">
        {scored.map(part => (
          <b className={TONES[part.level]} style={{ width: `${part.score}%` }} key={part.key}>{part.score > 1 && part.score}</b>
        ))}
      </div>
      <div className="pr-limits">
        <p style={{ width: `${SCORE_LIMITS.low}%` }}>Low risk, 0 to {SCORE_LIMITS.low}</p>
        <p style={{ width: `${SCORE_LIMITS.medium - SCORE_LIMITS.low}%` }}>
          Medium risk, {SCORE_LIMITS.low + 1} to {SCORE_LIMITS.medium}
        </p>
        <p>High risk, {SCORE_LIMITS.medium + 1} to {SCORE_MAX}</p>
      </div>
    </div>
  );
}

function Parts({ report }) {
  return (
    <section>
      <h2>{report.addsUp ? `How the ${report.score} adds up` : "The five parts"}</h2>
      <Bar parts={report.parts} />
      {report.score !== null && !report.addsUp && <p className="pr-label">{sumNote(report)}</p>}
      <ol className="pr-rows pr-parts" role="list">
        {report.parts.map(part => (
          <li key={part.key}>
            <b className="pr-n">{part.score}</b>
            <p>
              <b>{part.name}</b><br />
              {part.score === null ? "not scored" : `of ${PART_MAX}, ${part.level}`}
            </p>
            <p>{part.reason || part.question}<Origin>{sourceNumbers(part.sources)}</Origin></p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Side({ side, tone }) {
  return (
    <div>
      <p>{side.when}</p>
      <p className="pr-words"><Words {...side} tone={tone} /><Origin>{sourceNumbers(side.sources)}</Origin></p>
    </div>
  );
}

function Finding({ finding }) {
  if (finding.type === "pair") {
    const { word, tone } = VERDICTS[finding.verdict];
    return (
      <li>
        <b className="pr-n">{finding.n}</b>
        <p><b className={`pr-tag ${tone}`}>{word}</b></p>
        <Side side={finding.claim} tone={tone} />
        <Side side={finding.record} tone={tone} />
      </li>
    );
  }
  const origin = [
    sourceNumbers(finding.sources),
    finding.named.length > 0 && `Source named by the model: ${finding.named.join("; ")}`,
  ].filter(Boolean).join(". ");
  return (
    <li>
      <b className="pr-n">{finding.n}</b>
      <p>
        <b className={`pr-tag ${TONES[finding.level] || ""}`}>{finding.title}</b>
        {finding.level && <><br />{finding.level}</>}
      </p>
      <p className="pr-words pr-note">{finding.text}<Origin>{origin}</Origin></p>
    </li>
  );
}

function Findings({ report }) {
  const { findings, pasted } = report;
  if (findings.length === 0 && !pasted) {
    return (
      <section>
        <h2>Findings</h2>
        <p>We found nothing to question in what we read. That doesn’t prove the claims are true.</p>
      </section>
    );
  }
  return (
    <section>
      <h2>{report.kind === "sample" ? `What ${report.company} says, and what the record shows` : "What this check found"}</h2>
      {pasted && (
        <div className="pr-pasted">
          <p>
            You pasted this
            {pasted.length > LONGEST_QUOTE && `. It has ${thousands(pasted.length)} characters and begins like this`}
          </p>
          <blockquote className="pr-words">{quoted(opening(pasted, LONGEST_QUOTE))}</blockquote>
        </div>
      )}
      {findings.length > 0
        ? <ol className="pr-rows pr-findings" role="list">{findings.map(finding => <Finding finding={finding} key={finding.n} />)}</ol>
        : <p>We found nothing to question in this text. That doesn’t prove the claim is true.</p>}
    </section>
  );
}

function Sources({ report }) {
  const { sources } = report;
  if (sources.length === 0) return null;
  return (
    <section>
      <h2>Sources</h2>
      {sources.some(source => source.weight) && (
        <p className="pr-intro">The weight ranks sources. It does not change the score.</p>
      )}
      <ol className="pr-rows pr-sources" role="list">
        {sources.map(source => (
          <li key={source.n}>
            <b className="pr-n">{source.n}</b>
            <div>
              <p><b>{source.title}</b></p>
              <p>{[source.date || "No date", source.publisher].filter(Boolean).join(", ")}</p>
              {source.href
                ? <p><a href={source.href}>{source.href}</a></p>
                : <p>No link was stored for this source.</p>}
            </div>
            <p>{source.weight && `Weight ${source.weight.total}`}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function PrintReport({ report }) {
  return (
    <article className="print-report">
      <Margins report={report} />
      <div className={report.sources.length > 0 ? "pr-first" : undefined}>
        <Verdict report={report} />
        <Parts report={report} />
        <Findings report={report} />
      </div>
      <Sources report={report} />
      <section>
        <h2>What this report did not check</h2>
        <ul className="pr-lines" role="list">
          {report.notChecked.map(line => <li key={line}>{line}</li>)}
        </ul>
      </section>
      <section className="pr-citation">
        <h2>Citation</h2>
        <p className="pr-even">{citationOf(report)}</p>
      </section>
    </article>
  );
}
