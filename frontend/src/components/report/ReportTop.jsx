// The slim bar and the verdict band.
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "../../router.jsx";
import { TONES } from "../../lib/parts.js";
import { ReadFrom } from "./ReadFrom.jsx";

/**
 * The bar stays at the top while scrolling. `back` is where the reader came
 * from; `children` are the actions, folded into a menu on a phone.
 */
export function SlimBar({ report, back, overWhite, children }) {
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

  const tone = report.provisional || !report.level ? "plain" : TONES[report.level];
  return (
    <div className={`slim${overWhite ? " over-white" : ""}`} ref={bar}>
      <div className="wrap slim-in">
        <Link className="back" to={back.to} back={back.steps}>Back<span className="wide-only"> to {back.label}</span></Link>
        <p className="slim-name">
          <span className={`tag ${tone}`}>
            {report.score === null
              ? `${report.company}, not scored`
              : <>{`${report.company}, ${report.score}`}<span className="slim-risk">{`, ${report.level} risk`}</span></>}
          </span>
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

/** The verdict from edge to edge, in the colour of the result. */
export function VerdictBand({ report, bandRef }) {
  const { score, level, provisional } = report;
  const filled = level && !provisional;
  const title = level
    ? `${report.company}, ${level} risk of greenwashing`
    : `${report.company} was not scored`;
  return (
    <section className={`band ${filled ? TONES[level] : "unscored"}`} ref={bandRef}>
      <div className="wrap band-in">
        {score === null ? (
          <p className="score none">Not scored</p>
        ) : (
          <p className={`score${provisional ? " outline" : ""}`}>
            <span className="vh">Score </span>{score}<span className="of"> of 100</span>
          </p>
        )}
        <div className="band-text">
          <h1>{title}</h1>
          {report.about && <p className="who">{report.about.who}</p>}
          {provisional && (
            <p className="verdict">
              Only a first impression. We found no other sources, so this number rests on the
              company’s own words.
            </p>
          )}
          {report.verdict && (
            <p className={provisional || report.verdict.length > 180 ? "verdict long" : "verdict"}>{report.verdict}</p>
          )}
          <p className="sample">
            {report.label}
            <ReadFrom pages={report.pages} />
          </p>
        </div>
      </div>
    </section>
  );
}
