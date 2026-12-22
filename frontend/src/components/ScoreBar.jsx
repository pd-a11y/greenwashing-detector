// The score as one bar of five segments on a scale from 0 to 100.
import { useLayoutEffect, useRef } from "react";
import { PARTS, SCORE_LIMITS, TONES } from "../lib/parts.js";

/** Each part with the place where its segment starts. */
function segmentsOf(parts) {
  return parts.reduce((done, part) => {
    const last = done[done.length - 1];
    const start = last ? last.start + (last.score ?? 0) : 0;
    return [...done, { ...part, start }];
  }, []);
}

const spoken = (parts, score) =>
  parts.map(part => (part.score === null
    ? `${part.name}, not scored`
    : `${part.name} ${part.score}, ${part.level}`)).join(". ") +
  (score === null ? "." : `. Together ${score} of 100. ` +
    `Low risk ends at ${SCORE_LIMITS.low}, medium risk ends at ${SCORE_LIMITS.medium}.`);

export function ScoreBar({ parts, score }) {
  const figure = useRef(null);

  // The names stand in one row while they fit. When two would collide they
  // step down like stairs, and on the narrowest bars the numbers move up to
  // the names.
  useLayoutEffect(() => {
    const element = figure.current;
    const fit = () => {
      element.classList.remove("stairs", "tiny");
      const names = [...element.querySelectorAll(".name")];
      const right = element.getBoundingClientRect().right;
      const apart = names.every((name, index) => {
        const end = name.firstElementChild.getBoundingClientRect().right + 10;
        const next = names[index + 1]?.getBoundingClientRect().left ?? right + 10;
        return end <= next;
      });
      const tiny = [...element.querySelectorAll(".seg")].some(segment => segment.offsetWidth < 30);
      element.classList.toggle("stairs", !apart || tiny);
      element.classList.toggle("tiny", tiny);
    };
    fit();
    let live = true;
    document.fonts?.ready.then(() => { if (live) fit(); });
    const watcher = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    watcher?.observe(element.parentElement);
    return () => { live = false; watcher?.disconnect(); };
  }, [parts]);

  const segments = segmentsOf(parts);
  return (
    <div className="fig" role="img" aria-label={spoken(parts, score)} ref={figure}>
      <div className="names">
        {segments.map((part, index) => (
          <div className="lead-line" key={part.key} style={{ "--x": `${part.start}%`, "--row": index + 1 }} />
        ))}
        {segments.map((part, index) => (
          <div className="name" key={part.key} style={{ "--x": `${part.start}%`, "--row": index + 1 }}>
            <span>
              <b>{part.name}</b>
              {part.score === null
                ? <i>, not scored</i>
                : <><i className="pts">, {part.score}</i><i className="lv">, {part.level}</i></>}
            </span>
          </div>
        ))}
      </div>
      <div className="track">
        {segments.filter(part => part.score !== null).map(part => (
          <div
            className={`seg ${TONES[part.level]}`}
            key={part.key}
            style={{ left: `${part.start}%`, width: `${part.score}%` }}
          >
            <b>{part.score}</b>
            <i>{part.level}</i>
          </div>
        ))}
      </div>
      <div className="zones">
        <p style={{ width: `${SCORE_LIMITS.low}%` }}><b>Low risk</b><span>0 to {SCORE_LIMITS.low}</span></p>
        <p style={{ width: `${SCORE_LIMITS.medium - SCORE_LIMITS.low}%` }}>
          <b>Medium risk</b><span>{SCORE_LIMITS.low + 1} to {SCORE_LIMITS.medium}</span>
        </p>
        <p style={{ width: `${100 - SCORE_LIMITS.medium}%` }}>
          <b>High risk</b><span>{SCORE_LIMITS.medium + 1} to 100</span>
        </p>
      </div>
    </div>
  );
}

/** The same bar in one line, for lists. `parts` may miss some or all scores. */
export function MiniBar({ parts, score }) {
  const known = PARTS.map(part => parts.find(item => item.key === part.key))
    .filter(part => part && part.score !== null);
  if (known.length === 0) return null;
  return (
    <div className="mini-bar" role="img" aria-label={spoken(parts, score)}>
      {known.map(part => (
        <span className={TONES[part.level]} key={part.key} style={{ width: `${part.score}%` }} />
      ))}
    </div>
  );
}
