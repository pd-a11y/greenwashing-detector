// A whole report: bar, verdict, score, findings, parts, sources, limits, citation.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, navigate, useLocation } from "../../router.jsx";
import { SiteFooter } from "../Shell.jsx";
import { ScoreBar } from "../ScoreBar.jsx";
import { sumNote } from "../../lib/parts.js";
import { citationOf } from "../../lib/report.js";
import { copyText } from "../../lib/copy.js";
import { notice } from "../../notice.js";
import { SlimBar, VerdictBand } from "./ReportTop.jsx";
import { Findings } from "./Findings.jsx";
import { Parts } from "./Parts.jsx";
import { Sources } from "./Sources.jsx";
import { SourceContext } from "./SourceLinks.jsx";
import { SourcePanel } from "./SourcePanel.jsx";
import { PrintReport } from "./PrintReport.jsx";

const OVER_THE_PAGE = "(max-width: 1023px)";
const media = typeof window === "undefined" ? null : window.matchMedia(OVER_THE_PAGE);
const useOverThePage = () => useSyncExternalStore(
  useCallback(listener => {
    media?.addEventListener("change", listener);
    return () => media?.removeEventListener("change", listener);
  }, []),
  () => Boolean(media?.matches),
  () => false,
);

const BACK_LABELS = {
  "/": "GreenCheck", "/reports": "reports", "/compare": "the comparison", "/check": "the check page",
};

/** Where "Back" leads: the page the reader came from, or Home for a shared link. */
function backTarget(from) {
  const path = String(from || "/").split("?")[0];
  return BACK_LABELS[path] ? { to: from, label: BACK_LABELS[path] } : { to: "/", label: BACK_LABELS["/"] };
}

/** The number in #source-2, when the report has such a source. */
function sourceInHash(hash, report) {
  const n = Number(/^#source-(\d+)$/.exec(hash)?.[1]);
  return n >= 1 && n <= report.sources.length ? n : null;
}

/**
 * The source panel, driven by the address. Opening it adds a history entry,
 * so Back closes it. The report beside it gets narrower, so the line the
 * reader was looking at is held in place.
 */
function useSourcePanel(report) {
  const { path, search, hash, state } = useLocation();
  const current = sourceInHash(hash, report);
  const isOpen = current !== null;
  const opener = useRef(null);
  const wasOpen = useRef(false);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (isOpen && !opener.current) {
      opener.current = document.querySelector(`.sources a[href="#source-${sourceInHash(window.location.hash, report)}"]`);
    }
    const element = opener.current;
    const before = element?.getBoundingClientRect().top;
    root.classList.toggle("with-panel", isOpen);
    if (element && isOpen !== wasOpen.current) {
      window.scrollBy(0, element.getBoundingClientRect().top - before);
    }
    if (!isOpen && wasOpen.current && element) {
      element.focus({ preventScroll: true });
      element.scrollIntoView({ block: "nearest" });
      opener.current = null;
    }
    wasOpen.current = isOpen;
  }, [isOpen, report]);

  useEffect(() => () => document.documentElement.classList.remove("with-panel"), []);

  const here = `${path}${search}`;
  const { finding = null } = state;
  const open = useCallback((n, element, fromFinding) => {
    opener.current = element;
    navigate(`${here}#source-${n}`, {
      replace: isOpen,
      state: { ...state, panel: isOpen ? state.panel : true, finding: fromFinding },
    });
    // Already open: the panel stays, so move focus into it by hand.
    if (isOpen) document.getElementById("panel-close")?.focus({ preventScroll: true });
  }, [here, isOpen, state]);

  const step = n => navigate(`${here}#source-${n}`, { replace: true, state });
  const close = useCallback(() => {
    if (state.panel) window.history.back();
    else navigate(here, { replace: true, state });
  }, [here, state]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const escape = event => { if (event.key === "Escape") close(); };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [isOpen, close]);

  return { current, finding, open, step, close };
}

function Citation({ report }) {
  const [copied, setCopied] = useState(false);
  const [width, setWidth] = useState(null);
  const button = useRef(null);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy() {
    setWidth(button.current.offsetWidth);
    setCopied(await copyCitation(report));
  }
  return (
    <section className="block wrap" id="citation">
      <h2>Citation</h2>
      <div className="body">
        <p className="say">{citationOf(report)}</p>
        <p>
          <button className="btn" type="button" ref={button} style={width ? { minWidth: width } : undefined} onClick={copy}>
            {copied ? "Copied" : "Copy citation"}
          </button>
        </p>
      </div>
    </section>
  );
}

async function copyCitation(report) {
  const done = await copyText(citationOf(report));
  notice(done ? "Citation copied." : "Copying did not work. Select the text instead.");
  return done;
}

export function ReportView({ report, actions }) {
  const { state } = useLocation();
  const overThePage = useOverThePage();
  const { current, finding, open, step, close } = useSourcePanel(report);
  const isOpen = current !== null;
  const modal = isOpen && overThePage;

  // The bar gets its line once the coloured band has scrolled away.
  const band = useRef(null);
  const [overWhite, setOverWhite] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const watcher = new IntersectionObserver(
      ([entry]) => setOverWhite(!entry.isIntersecting),
      { rootMargin: "-60px 0px 0px 0px" },
    );
    watcher.observe(band.current);
    return () => watcher.disconnect();
  }, []);

  const context = useMemo(() => ({ current, open }), [current, open]);
  const other = report.id === "bp" ? "patagonia" : "bp";

  return (
    <SourceContext value={context}>
      <div className="page" inert={modal}>
        <SlimBar report={report} back={backTarget(state.from)} overWhite={overWhite}>
          <Link to={`/compare?a=${encodeURIComponent(report.id)}&b=${other}`}>Compare</Link>
          <button className="quiet-btn" type="button" onClick={() => window.print()}>Save as PDF</button>
          <button className="quiet-btn" type="button" onClick={() => copyCitation(report)}>Copy citation</button>
          {actions}
        </SlimBar>
        <main id="main" tabIndex={-1}>
          <VerdictBand report={report} bandRef={band} />
          {report.parts.some(part => part.score !== null) && (
            <section className="sum wrap" aria-labelledby="sum-title">
              <h2 className="vh" id="sum-title">The score as one bar</h2>
              <ScoreBar parts={report.parts} score={report.score} />
              <p className="bar-note">{sumNote(report)} A higher number is worse.</p>
            </section>
          )}
          <Findings report={report} />
          <Parts report={report} />
          <Sources report={report} />
          <section className="block wrap" id="not-checked">
            <h2>What this report did not check</h2>
            <ul className="body lines" role="list">
              {report.notChecked.map(line => <li key={line}>{line}</li>)}
            </ul>
          </section>
          <Citation report={report} />
        </main>
        <SiteFooter />
      </div>
      {isOpen && (
        <SourcePanel
          report={report}
          n={current}
          finding={finding}
          modal={modal}
          onStep={step}
          onClose={close}
        />
      )}
      <PrintReport report={report} />
    </SourceContext>
  );
}
