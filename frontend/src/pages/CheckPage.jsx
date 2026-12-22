// /check: start a check in one of three ways, watch it run, and learn why when
// it ends without a score. With a score it becomes the report, see RunLine.jsx.
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { Link, navigate, useLocation } from "../router.jsx";
import { wakeServer } from "../api/client.js";
import { LIVE_CHECKS, SETUP_URL } from "../config.js";
import { notice } from "../notice.js";
import {
  forgetFailure, forgetRun, runUnderWay, sawFailure, startRun, tryAgain, useRun,
} from "../lib/checkRun.js";
import { explainFailure } from "../lib/failures.js";
import { focusHeading } from "../lib/focusHeading.js";
import { sampleByName } from "../lib/samples.js";
import { useTitle } from "../lib/useTitle.js";
import { Page } from "../components/Shell.jsx";
import { ClaimForm } from "../components/check/ClaimForm.jsx";
import { CompanyForm } from "../components/check/CompanyForm.jsx";
import { setDraft } from "../components/check/drafts.js";
import { PdfForm } from "../components/check/PdfForm.jsx";
import { RunFailed } from "../components/check/RunFailed.jsx";
import { RunView } from "../components/check/RunView.jsx";

const WAYS = [
  { type: "company", to: "/check", label: "Company name" },
  { type: "claim", to: "/check?with=claim", label: "Paste a claim" },
  { type: "pdf", to: "/check?with=pdf", label: "Upload a report (PDF)" },
];
const wayOf = search => {
  const asked = new URLSearchParams(search).get("with");
  return WAYS.find(way => way.type === asked) || WAYS[0];
};

/** The five samples need no check: their names lead straight to the report. */
function checkCompany(company, replace = false) {
  const sample = sampleByName(company);
  const first = runUnderWay();
  if (sample) {
    navigate(sample.path, { replace, state: { from: "/check" } });
  } else if (!first) {
    startRun(company, { type: "company" });
  } else if (first.company !== company) {
    notice(`One check at a time. ${first.company} is still being checked.`);
  }
}

const viewOf = run => {
  if (!run) return "form";
  return run.end?.reason ? "failed" : "running";
};

function titleOf(view, run) {
  if (view === "form") return "Check a company";
  if (view === "running") return `Checking ${run.company}`;
  return explainFailure(run.end.reason, run.company, run.input.type).title;
}

/**
 * When the page changes in place, it starts at the top with the focus on its
 * heading. The function returned here names a field to go to instead.
 */
function useFocusOnChange(view) {
  const shown = useRef(null);
  const field = useRef(null);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = view;
    if (before === null || before === view) return;
    window.scrollTo(0, 0);
    const wanted = document.getElementById(field.current);
    field.current = null;
    if (wanted) {
      wanted.focus();
      if (wanted.matches("input")) wanted.select();
    } else {
      focusHeading();
    }
  }, [view]);
  return useCallback(id => { field.current = id; }, []);
}

function WaysToStart({ way }) {
  function pasteInstead() {
    flushSync(() => navigate("/check?with=claim", { replace: true }));
    document.getElementById("claim").focus();
  }
  return (
    <>
      <section className="page-head wrap">
        <h1>Check a company</h1>
        <nav className="ways" aria-label="Ways to start">
          <ul role="list">
            {WAYS.map(({ type, to, label }) => (
              <li key={type}>
                <Link to={to} replace aria-current={type === way.type ? "page" : undefined}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>
      <div className="check wrap">
        {way.type === "company" && <CompanyForm onCheck={checkCompany} />}
        {way.type === "claim" && <ClaimForm onCheck={startRun} />}
        {way.type === "pdf" && <PdfForm onCheck={startRun} onPaste={pasteInstead} />}
      </div>
    </>
  );
}

function LiveCheck() {
  const { search, state, how } = useLocation();
  const run = useRun();
  const view = viewOf(run);
  const focusOn = useFocusOnChange(view);
  useTitle(`${titleOf(view, run)} | GreenCheck`);

  // Home, and "Check again" in Reports, send people here to start at once. That
  // is taken out of the history entry, so Back or a reload can't start it again.
  useLayoutEffect(() => {
    if (how === "push" && !state.why) forgetFailure();
    if (!state.start) return;
    navigate("/check", { replace: true });
    setDraft({ company: state.company });
    checkCompany(state.company, true);
  }, [how, state]);

  useEffect(wakeServer, []);
  useEffect(() => { if (view === "failed") sawFailure(); }, [view]);

  /** Back to a form, with everything still in it. */
  function show(type, field = null) {
    focusOn(field);
    forgetRun();
    navigate(WAYS.find(way => way.type === type).to, { replace: true });
  }

  function cancel() {
    show(run.input.type);
    notice("Stopped waiting. The server may still finish this check.");
  }

  const can = {
    paste() {
      setDraft({ company: run.company });
      show("claim", "claim");
    },
    edit: () => show("claim", "claim"),
    again: tryAgain,
    startOver: () => show("company", "company"),
  };

  return (
    <Page>
      {view === "form" && <WaysToStart way={wayOf(search)} />}
      {view === "running" && <RunView run={run} onCancel={cancel} />}
      {view === "failed" && <RunFailed run={run} can={can} />}
    </Page>
  );
}

function ChecksAreOff() {
  useTitle("Check a company | GreenCheck");
  return (
    <Page>
      <section className="page-head wrap">
        <h1>Check a company</h1>
        <p className="lead">
          New checks are switched off on this site. The code is public, so you can run them yourself
          with your own API keys.
        </p>
        <p className="acts state-acts">
          <a className="tap" href={SETUP_URL}>Set it up</a>
          <Link className="tap" to="/reports">See the sample reports</Link>
        </p>
      </section>
    </Page>
  );
}

export const CheckPage = LIVE_CHECKS ? LiveCheck : ChecksAreOff;
