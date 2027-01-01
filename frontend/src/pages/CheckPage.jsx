// /check: start a check in one of three ways, watch it run, and learn why when
// it ends without a score. With a score it becomes the report, see RunLine.jsx.
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { navigate, useLocation } from "../router.jsx";
import { wakeServer } from "../api/client.js";
import { LIVE_CHECKS } from "../config.js";
import { notice } from "../notice.js";
import { forgetFailure, forgetRun, sawFailure, tryAgain, useRun } from "../lib/checkRun.js";
import { explainFailure } from "../lib/failures.js";
import { focusHeading } from "../lib/focusHeading.js";
import { sampleByName } from "../lib/samples.js";
import { useTitle } from "../lib/useTitle.js";
import { SampleStrip } from "../components/SampleStrip.jsx";
import { Page } from "../components/Shell.jsx";
import { ClaimForm } from "../components/check/ClaimForm.jsx";
import { CompanyForm } from "../components/check/CompanyForm.jsx";
import { setDraft } from "../components/check/drafts.js";
import { LookUp } from "../components/check/LookUp.jsx";
import { PdfForm } from "../components/check/PdfForm.jsx";
import { RunFailed } from "../components/check/RunFailed.jsx";
import { RunView } from "../components/check/RunView.jsx";
import { beginCheck, wayAddress, wayOf } from "../components/check/ways.js";
import { Ways } from "../components/check/Ways.jsx";

/** The five samples need no check: their names lead straight to the report. */
function checkCompany(company, replace = false) {
  const sample = sampleByName(company);
  if (sample) {
    setDraft({ company: "" });
    navigate(sample.path, { replace, state: { from: "/check" } });
  } else {
    beginCheck(company, { type: "company" });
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
        <Ways page="/check" way={way} />
      </section>
      <div className="check wrap">
        {way.type === "company" && <CompanyForm onCheck={checkCompany} />}
        {way.type === "claim" && <ClaimForm onCheck={beginCheck} />}
        {way.type === "pdf" && <PdfForm onCheck={beginCheck} onPaste={pasteInstead} />}
      </div>
    </>
  );
}

function LiveCheck() {
  const { search, state, how } = useLocation();
  const run = useRun();
  const view = viewOf(run);
  const focusOn = useFocusOnChange(view);
  useTitle(`${titleOf(view, run)} | Greenwashing Detector`);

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
    navigate(wayAddress("/check", type), { replace: true });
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

/** Without live checks this address still has the field and the five samples, as Home does. */
function ChecksAreOff() {
  useTitle("Check a company | Greenwashing Detector");
  return (
    <Page>
      <section className="page-head wrap">
        <h1>Check a company</h1>
        <LookUp from="/check" />
      </section>
      <SampleStrip from="/check" />
    </Page>
  );
}

export const CheckPage = LIVE_CHECKS ? LiveCheck : ChecksAreOff;
