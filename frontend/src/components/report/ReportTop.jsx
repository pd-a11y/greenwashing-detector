// What a report opens with: the bar that stays, the name, and the verdict.
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "../../router.jsx";
import { PART_MAX, riskWord, SCORE_LIMITS, SCORE_MAX, TONES } from "../../lib/parts.js";
import { VERDICTS } from "../../lib/verdicts.js";
import { Gauge } from "../Gauge.jsx";
import { ReadFrom } from "./ReadFrom.jsx";

/** A score that rests on the company's own words alone has no colour. */
const toneOf = ({ level, provisional }) => (level && !provisional ? TONES[level] : null);

/**
 * The bar stays at the top while scrolling. `back` is where the reader came
 * from; `children` are the actions, folded into a menu on a phone.
 */
export function SlimBar({ report, back, children }) {
  const [open, setOpen] = useState(false);
  const bar = useRef(null);
  const button = useRef(null);
  const actionsId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const outside = event => { if (!bar.current.contains(event.target)) setOpen(false); };
    const escape = event => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("click", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("click", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  return (
    <div className="slim" ref={bar}>
      <div className="wrap slim-in">
        <Link className="back" to={back.to} back={back.steps}>Back<span className="wide-only"> to {back.label}</span></Link>
        <p className="slim-name">{report.company}</p>
        <p className={`slim-score ${toneOf(report) ?? ""}`}>
          {report.score !== null && <b>{report.score}</b>} {riskWord(report.score)}
        </p>
        <button
          className="quiet-btn menu-btn"
          type="button"
          ref={button}
          aria-expanded={open}
          aria-controls={actionsId}
          onClick={() => setOpen(!open)}
        >
          Menu
        </button>
        <div className={`actions${open ? " open" : ""}`} id={actionsId} onClick={() => setOpen(false)}>
          {children}
        </div>
      </div>
    </div>
  );
}

const RANGES = {
  low: [0, SCORE_LIMITS.low],
  medium: [SCORE_LIMITS.low + 1, SCORE_LIMITS.medium],
  high: [SCORE_LIMITS.medium + 1, SCORE_MAX],
};

function Risk({ report: { score, level, provisional } }) {
  if (provisional) {
    return "Only a first impression. We found no other sources, so this number rests on the company’s own words.";
  }
  if (score === null) return "Not scored";
  const [from, to] = RANGES[level];
  return <><span className={`dot ${TONES[level]}`}>{riskWord(score)}</span> <span className="aside">{from} to {to}</span></>;
}

/** How the findings turned out, each group in its colour: an example says so itself, an AI gives a level. */
const GROUPS = {
  sample: [["bad", "bad"], ["warn", "mixed"], ["ok", "good"]],
  live: [["bad", "high"], ["warn", "medium"], ["ok", "low"]],
};

function Tally({ report: { kind, findings } }) {
  if (findings.length === 0) return "None";
  const tones = findings.map(({ type, verdict, level }) => (type === "pair" ? VERDICTS[verdict].tone : TONES[level]));
  return (
    <>
      <a href="#findings">{findings.length}<span className="vh"> findings</span></a>
      {GROUPS[kind].map(([tone, word]) => [tone, word, tones.filter(item => item === tone).length])
        .filter(([, , count]) => count > 0)
        .map(([tone, word, count]) => <span className={`dot ${tone}`} key={tone}>{count} {word}</span>)}
    </>
  );
}

function Facts({ report }) {
  const { sources, label, pages } = report;
  return (
    <dl className="facts">
      <div><dt>Risk</dt><dd><Risk report={report} /></dd></div>
      <div><dt>Findings</dt><dd className="tally"><Tally report={report} /></dd></div>
      <div><dt>Sources</dt><dd>{sources.length > 0 ? <a href="#sources">{sources.length}<span className="vh"> sources</span></a> : "None"}</dd></div>
      <div><dt>How it was made</dt><dd className="made">{label}<ReadFrom pages={pages} /></dd></div>
    </dl>
  );
}

/** The five parts as small fields. "How we got 53" says the same in words, so a screen reader skips them. */
function Tiles({ report: { parts, score, addsUp } }) {
  if (parts.every(part => part.score === null)) return null;
  return (
    <div className="tiles" aria-hidden="true">
      <p className="label">0 to {PART_MAX} points each</p>
      <ul>
        {parts.map(part => (
          <li className={part.level ? TONES[part.level] : ""} key={part.key}>
            <b>{part.score ?? "–"}</b>
            <span>{part.name}</span>
          </li>
        ))}
        {addsUp && <li className="sum"><b>{score}</b><span>Together</span></li>}
      </ul>
    </div>
  );
}

/** Who it is, how much risk there is, and what that rests on. */
export function VerdictBand({ report }) {
  const { company, score, level, provisional } = report;
  const tone = toneOf(report);
  return (
    <section className="band">
      <div className="mast">
        <p className="label">{report.kind === "sample" ? "Example report" : "Live check"}</p>
        <h1>{company}<span className="vh">{level ? `, ${level} risk of greenwashing` : " was not scored"}</span></h1>
        {report.about && <p className="who">{report.about.who}</p>}
      </div>
      <div className="v-grid">
        <div className={`v-score ${tone ?? ""}`}>
          <p className="label">Score</p>
          {score === null ? <p className="score none">Not scored</p> : (
            <>
              <Gauge score={score} tone={tone}>
                <p className="score"><span className="vh">Score </span>{score}<span className="of"> of {SCORE_MAX}</span></p>
              </Gauge>
              <p className="v-risk"><span className={tone ? "tag" : "tag plain"}>{riskWord(score)}{provisional && ", a first impression"}</span></p>
              <p className="v-say">0 is best, {SCORE_MAX} is worst.</p>
            </>
          )}
        </div>
        <Facts report={report} />
        <Tiles report={report} />
      </div>
    </section>
  );
}
