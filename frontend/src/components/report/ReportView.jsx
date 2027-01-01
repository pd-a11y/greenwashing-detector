// A whole report. First what everybody needs: the score, the reason in one
// sentence, and what we found. Everything else is there too, but opens only
// when asked for.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link, navigate, useLocation } from "../../router.jsx";
import { Fold } from "../Fold.jsx";
import { SiteFooter, SiteHeader } from "../Shell.jsx";
import { WordNotes } from "../WordNotes.jsx";
import { citationOf } from "../../lib/report.js";
import { PART_MAX } from "../../lib/parts.js";
import { copyText } from "../../lib/copy.js";
import { explainOnce, GREENWASHING, newWords } from "../../lib/words.js";
import { notice } from "../../notice.js";
import { SlimBar, VerdictBand } from "./ReportTop.jsx";
import { Findings, firstSight } from "./Findings.jsx";
import { Parts } from "./Parts.jsx";
import { ReportRules } from "./ReportRules.jsx";
import { Section } from "./Section.jsx";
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
  "/": "search", "/reports": "reports", "/compare": "the comparison", "/check": "the check page",
};

/** Where "Back" leads: the page the reader came from, or Home for a shared link. */
function backTarget({ from, back }) {
  const label = BACK_LABELS[from?.split("?")[0]];
  return label ? { to: from, label, steps: back } : { to: "/", label: BACK_LABELS["/"] };
}

/** The number in #source-2, when the report has such a source. */
function sourceInHash(hash, report) {
  const n = Number(/^#source-(\d+)$/.exec(hash)?.[1]);
  return n >= 1 && n <= report.sources.length ? n : null;
}

/** The link that opened a source, or the button that has hidden it meanwhile. */
const reachable = link => (link.offsetParent ? link
  : document.querySelector(`button[aria-controls="${link.closest("[hidden]")?.id}"]`));

/** The link to a source that was opened by its address: in the finding the reader came from, or the first one. */
function openerOf(n, finding) {
  const links = [...document.querySelectorAll(`a[href="#source-${n}"]`)];
  return links.find(link => link.closest(`#finding-${finding}`)) ?? links.find(link => link.offsetParent) ?? links[0];
}

/**
 * The source panel, driven by the address. Opening it adds a history entry,
 * so Back closes it. The report beside it gets narrower, so the line the
 * reader was looking at is held in place.
 */
function useSourcePanel(report) {
  const { path, search, hash, state } = useLocation();
  const { finding = null } = state;
  const current = sourceInHash(hash, report);
  const isOpen = current !== null;
  const opener = useRef(null);
  const wasOpen = useRef(false);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (isOpen && !opener.current) {
      opener.current = openerOf(current, finding);
    }
    const element = opener.current;
    const before = element?.getBoundingClientRect().top;
    root.classList.toggle("with-panel", isOpen);
    if (element && isOpen !== wasOpen.current) {
      window.scrollBy(0, element.getBoundingClientRect().top - before);
    }
    if (!isOpen && wasOpen.current && element) {
      const target = reachable(element);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "nearest" });
      opener.current = null;
    }
    wasOpen.current = isOpen;
    // Only when it opens or closes, not for every step to another source.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, report]);

  useEffect(() => () => document.documentElement.classList.remove("with-panel"), []);

  const here = `${path}${search}`;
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
    const done = await copyText(citationOf(report));
    notice(done ? "Text copied." : "Copying did not work. Select the text instead.");
    setCopied(done);
  }
  return (
    <>
      <p className="say">{citationOf(report)}</p>
      <p>
        <button className="btn" type="button" ref={button} style={width ? { minWidth: width } : undefined} onClick={copy}>
          {copied ? "Copied" : "Copy this text"}
        </button>
      </p>
    </>
  );
}

// A big first letter needs a second line to stand beside.
const LONG_ENOUGH_FOR_A_BIG_LETTER = 110;

/** The whole report in a sentence or two, and what the word greenwashing means. */
function InShort({ verdict, words }) {
  // A big first letter would tear a name like BP or H&M apart.
  const bigLetter = verdict.length > LONG_ENOUGH_FOR_A_BIG_LETTER && /^\p{Lu}\p{Ll}/u.test(verdict);
  return (
    <Section id="in-short" n={1} label="Summary" title="In short">
      <p className={bigLetter ? "lede big-letter" : "lede"}>{verdict}</p>
      <WordNotes words={words} />
    </Section>
  );
}

/** What stands behind the findings, one line for each. */
function MoreDetails({ report }) {
  const { sources } = report;
  return (
    <Section id="details" n={4} label="Sources and rules" title="More details">
      {sources.length > 0 && (
        <Fold id="sources" title={sources.length === 1 ? "The source" : `All ${sources.length} sources`}>
          <Sources report={report} />
        </Fold>
      )}
      <Fold id="rules" title="Laws and standards"><ReportRules report={report} /></Fold>
      <Fold id="not-checked" title="What we did not check">
        <ul className="lines" role="list">{report.notChecked.map(line => <li key={line}>{line}</li>)}</ul>
      </Fold>
      <Fold id="citation" title="How to quote this report"><Citation report={report} /></Fold>
    </Section>
  );
}

function WhatNext({ compareTo }) {
  return (
    <section className="next wrap" aria-labelledby="next-title">
      <h2 id="next-title">What next?</h2>
      <p className="acts">
        <Link className="btn" to={compareTo}>Compare with another company</Link>
        <Link className="tap" to="/">Look up another company</Link>
      </p>
    </section>
  );
}

const foundTitle = ({ kind, company }) =>
  (kind === "sample" ? `What ${company} says, and what we found` : "What we found");

export function ReportView({ report, actions }) {
  const { state } = useLocation();
  const overThePage = useOverThePage();
  const { current, finding, open, step, close } = useSourcePanel(report);
  const isOpen = current !== null;
  const modal = isOpen && overThePage;

  const context = useMemo(() => ({ current, open }), [current, open]);
  const compareTo = `/compare?a=${encodeURIComponent(report.id)}&b=${report.id === "bp" ? "patagonia" : "bp"}`;
  // A hard word is explained where it comes up first: in the verdict, or in a
  // finding. A text that opens on demand explains the ones that only it has.
  const atFirstSight = useMemo(() => [report.verdict ?? "", ...report.findings.map(firstSight)], [report]);
  const [inVerdict, ...inFindings] = useMemo(() => explainOnce(atFirstSight), [atFirstSight]);
  const explain = text => newWords(text, atFirstSight.join(" "));

  return (
    <SourceContext value={context}>
      <div className="page" inert={modal}>
        <SiteHeader />
        <SlimBar report={report} back={backTarget(state)}>
          <Link className="quiet-btn" to={compareTo}>Compare</Link>
          <button className="quiet-btn" type="button" onClick={() => window.print()}>Save as PDF</button>
          {actions}
        </SlimBar>
        <main id="main" tabIndex={-1}>
          <VerdictBand report={report} />
          <InShort verdict={report.verdict ?? "This report was stored without a summary."} words={[GREENWASHING, ...inVerdict]} />
          <Section
            id="adds-up"
            n={2}
            label="Points"
            title={report.addsUp ? `How we got ${report.score}` : "The five parts of the score"}
            note={`0 is best, ${PART_MAX} is worst`}
          >
            <Parts report={report} explain={explain} />
          </Section>
          <Section id="findings" n={3} label="Findings" title={foundTitle(report)}>
            <Findings report={report} words={inFindings} explain={explain} />
          </Section>
          <MoreDetails report={report} />
          <WhatNext compareTo={compareTo} />
        </main>
        <SiteFooter />
      </div>
      {isOpen && (
        <SourcePanel
          report={report}
          n={current}
          finding={finding}
          modal={modal}
          explain={explain}
          onStep={step}
          onClose={close}
        />
      )}
      <PrintReport report={report} />
    </SourceContext>
  );
}
