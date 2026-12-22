// The company's own sentence with marker strokes, and a note for each stroke.
// On a wide screen every note hangs directly under its stroke, so the strokes
// are measured and their positions handed to the stylesheet.
import { useLayoutEffect, useRef } from "react";
import { VERDICTS } from "../lib/verdicts.js";

const DRAWN = "gc.drawn";

/** The strokes draw themselves once per visit, and again after a reload. */
function shouldDraw() {
  try {
    const seen = sessionStorage.getItem(DRAWN) === "1";
    sessionStorage.setItem(DRAWN, "1");
    const reloaded = performance.getEntriesByType?.("navigation")[0]?.type === "reload";
    return !seen || (reloaded && performance.now() < 4000);
  } catch {
    return true;
  }
}

/**
 * `lines` holds the quote line by line. Each piece is a string, or
 * { stroke: n, text, verdict } for a marked phrase. `notes` has one entry per
 * stroke, in reading order.
 */
export function MarkedQuote({ lines, notes, by }) {
  const figure = useRef(null);

  useLayoutEffect(() => {
    const element = figure.current;
    if (shouldDraw()) element.classList.add("draw");
    const strokes = [...element.querySelectorAll(".stroke")];
    const place = () => {
      const left = element.getBoundingClientRect().left;
      strokes.forEach(stroke => element.style.setProperty(
        `--x${stroke.dataset.stroke}`,
        `${Math.round(stroke.getBoundingClientRect().left - left)}px`,
      ));
    };
    place();
    let live = true;
    document.fonts?.ready.then(() => { if (live) place(); });
    const watcher = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(place);
    watcher?.observe(element);
    return () => { live = false; watcher?.disconnect(); };
  }, []);

  return (
    <figure className="copy" ref={figure}>
      <blockquote>
        <p>
          {lines.map((pieces, line) => (
            <span className={`ln ln${line + 1}`} key={line}>
              {pieces.map((piece, index) => (typeof piece === "string" ? piece : (
                <mark
                  key={index}
                  className={`stroke ${VERDICTS[piece.verdict].tone}`}
                  data-stroke={piece.stroke}
                  aria-describedby={`note-${piece.stroke}`}
                >
                  {piece.text}
                </mark>
              )))}{" "}
            </span>
          ))}
        </p>
      </blockquote>
      <figcaption>{by}</figcaption>
      <ul className="notes" role="list">
        {notes.map((note, index) => (
          <li className={`n${index + 1}`} id={`note-${index + 1}`} key={note.phrase}>
            <b className={`tag ${VERDICTS[note.verdict].tone}`}>{VERDICTS[note.verdict].word}</b>{" "}
            <span className="which">“{note.phrase}”</span>{" "}
            <span className="txt">{note.text}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
