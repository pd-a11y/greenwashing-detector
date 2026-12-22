// A check goes on while its visitor looks at other pages. One line at the top
// of those says how it stands, and a notice says when it has ended.
import { useEffect } from "react";
import { Link, navigate, useLocation } from "../../router.jsx";
import { saveLocalReport } from "../../localHistory.js";
import { notice } from "../../notice.js";
import { forgetRun, resumeRun, useRun } from "../../lib/checkRun.js";
import { liveReport } from "../../lib/report.js";
import { clearDraft } from "./drafts.js";

const CHECK_PAGE = "/check";
/** To the page that says why there is no score. Without this it would open an empty form. */
const TO_SEE_WHY = { why: true };

/** Saves the report. It opens at once for someone who is waiting for it, and nobody else is interrupted. */
function finish(run, isWaiting) {
  const { id, company, input: given, end } = run;
  const report = { id, ...end.report };
  // The report shows a pasted claim again. The text of a PDF has done its work.
  const input = { ...given, text: given.type === "claim" ? given.text : null };
  const { path } = liveReport(report, input);
  saveLocalReport(report, undefined, undefined, input);
  clearDraft(run);
  forgetRun();
  if (!isWaiting) {
    notice(`The report on ${company} is ready.`, {
      label: "Open it",
      run: () => navigate(path, { state: { from: `${window.location.pathname}${window.location.search}` } }),
    });
    return;
  }
  // It takes the place of the run in the history, so Back skips it.
  navigate(path, { replace: true, state: { from: CHECK_PAGE } });
  // Answered at once, before there was a run to ask about.
  if (!id) notice("The server already had this report, so no new check was run.");
}

export function RunLine() {
  const run = useRun();
  const { path } = useLocation();
  const isWaiting = path === CHECK_PAGE;
  const isNews = Boolean(run?.end?.reason) && !run.seen && !isWaiting;

  useEffect(resumeRun, []);
  useEffect(() => { if (run?.end?.report) finish(run, isWaiting); }, [run, isWaiting]);
  useEffect(() => {
    if (!isNews) return;
    notice(`${run.company} was not scored.`, {
      label: "See why",
      run: () => navigate(CHECK_PAGE, { state: TO_SEE_WHY }),
    });
    // Said once for each check, not for every change of it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNews]);

  if (!run || isWaiting || (run.end && !isNews)) return null;
  return (
    <aside className="run-line" aria-label="Your check">
      <p className="wrap">
        {isNews ? `${run.company} was not scored.` : `Checking ${run.company}.`}
        <Link className="tap" to={CHECK_PAGE} state={isNews ? TO_SEE_WHY : undefined}>
          {isNews ? "See why" : "See how far it is"}
        </Link>
      </p>
    </aside>
  );
}
