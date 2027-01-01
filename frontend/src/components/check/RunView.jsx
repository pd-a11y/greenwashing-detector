// A check that is running: what the server has reported so far, and nothing
// else. No bar and no percentage, because nobody knows how long it will take.
import { useEffect, useState } from "react";
import { PUBLIC_SERVER } from "../../config.js";
import { workLog } from "./steps.js";

const SLOW_START = 3;
const LONG_RUN = 60;
const [WAITING, STILL_WAITING] = PUBLIC_SERVER
  ? ["Waking the server. It sleeps when nobody uses it, so this can take a minute.",
    "Still waking the server. This time it takes longer than usual."]
  : ["Waiting for the service to answer.", "Still waiting for the service to answer."];

const secondsSince = start => Math.max(0, Math.floor((Date.now() - start) / 1000));

function useSecondsSince(start) {
  const [seconds, setSeconds] = useState(() => secondsSince(start));
  useEffect(() => {
    const timer = setInterval(() => setSeconds(secondsSince(start)), 250);
    return () => clearInterval(timer);
  }, [start]);
  return seconds;
}

/** 42 → "0:42". The digits are equally wide so nothing moves, but the colon is not a digit. */
const Clock = ({ seconds }) => (
  <p className="run-clock" role="timer" aria-label="Time so far">
    {Math.floor(seconds / 60)}<span>:</span>{String(seconds % 60).padStart(2, "0")}
  </p>
);

/** What there is to say about the waiting itself. A screen reader hears it once, without the count. */
function noteOn({ id, lost }, seconds) {
  if (lost) return "Connection lost. Trying again.";
  if (!id) return seconds >= LONG_RUN ? STILL_WAITING : seconds >= SLOW_START && WAITING;
  return seconds >= LONG_RUN && <>Still working<span aria-hidden="true">, {seconds} seconds so far</span>.</>;
}

export function RunView({ run, onCancel }) {
  const seconds = useSecondsSince(run.startedAt);
  return (
    <>
      <section className="page-head wrap">
        <h1>Checking {run.company}</h1>
        <div className="run-time">
          <Clock seconds={seconds} />
          {/* The second click of a double click on "Check" can land here. It means nothing. */}
          <button className="quiet-btn" type="button" onClick={event => { if (event.detail < 2) onCancel(); }}>
            Cancel
          </button>
          <p className={run.lost ? "run-note lost" : "run-note"} role="status">{noteOn(run, seconds)}</p>
        </div>
        <p className="run-free">You can look at other pages of this site meanwhile.</p>
      </section>
      <section className="run wrap" aria-label="Steps">
        <ol role="list" aria-live="polite">
          {workLog(run).map(({ name, found, state }, index) => (
            <li className={`run-step ${state}`} key={name} aria-current={state === "now" ? "step" : undefined} aria-atomic="true">
              <span className="run-n" aria-hidden="true">{`0${index + 1}`}</span>
              <span className="run-name">{name}</span>
              <span className="run-found">{found}</span>
              <span className="run-state">{state}</span>
            </li>
          ))}
        </ol>
        <div className="total">
          <p className="label">Score</p>
          <p>Not scored yet</p>
        </div>
      </section>
    </>
  );
}
