// /compare?a=bp&b=patagonia: two reports side by side. Without ids the page
// opens the pair compared last.
import { useEffect, useMemo, useRef } from "react";
import { navigate, useLocation } from "../router.jsx";
import {
  changePair, loadComparisons, onComparisonsChange, rememberPair, samePair, saveComparisons,
} from "../comparisons.js";
import { LIVE_CHECKS } from "../config.js";
import { loadLocalHistory, onLocalHistoryChange } from "../localHistory.js";
import { notice } from "../notice.js";
import { compareReports } from "../lib/compare.js";
import {
  compareAddress, comparedIds, namesBoth, pairOptions, rowOf, rowOptions, sampleRows, savedRows,
} from "../lib/reportRows.js";
import { sampleBySlug } from "../lib/samples.js";
import { useStored } from "../lib/stored.js";
import { useReport } from "../lib/useReport.js";
import { useTitle } from "../lib/useTitle.js";
import { Fold } from "../components/Fold.jsx";
import { Page } from "../components/Shell.jsx";
import { BothFindings } from "../components/compare/BothFindings.jsx";
import { ComparedBefore } from "../components/compare/ComparedBefore.jsx";
import { PartBars } from "../components/compare/PartBars.jsx";
import { PickSides } from "../components/compare/PickSides.jsx";
import { ScoreFields } from "../components/compare/ScoreFields.jsx";

/** With live checks off only the samples have an address. */
const allowed = id => (LIVE_CHECKS || sampleBySlug(id) ? id : null);

/** The reports this browser can open without asking the server. */
function useRowsHere() {
  const history = useStored(loadLocalHistory, onLocalHistoryChange);
  const samples = useMemo(() => sampleRows(), []);
  const saved = useMemo(() => (LIVE_CHECKS ? savedRows(history) : []), [history]);
  return { samples, saved };
}

/** Every report that can be picked. One that is open but in no list comes last. */
function groupsOf({ samples, saved }, open) {
  const listed = new Set([...samples, ...saved].map(row => row.id));
  const others = open.filter(report => report && !listed.has(report.id)).map(report => rowOf(report));
  return [["Five examples", samples], ["Saved in this browser", saved], ["On the server", others]]
    .filter(([, rows]) => rows.length > 0)
    .map(([name, rows]) => ({ name, options: rowOptions(rows) }));
}

export function ComparePage() {
  const { search, state } = useLocation();
  const heading = useRef(null);
  const here = useRowsHere();
  const pairs = pairOptions(useStored(loadComparisons, onComparisonsChange), [...here.samples, ...here.saved]);
  const [a, b] = comparedIds(search, pairs[0]?.ids);
  const address = compareAddress(a, b);
  const first = useReport(allowed(a));
  const second = useReport(allowed(b));
  const same = a === b;
  const comparison = useMemo(
    () => (!same && first.report && second.report ? compareReports(first.report, second.report) : null),
    [same, first.report, second.report],
  );
  const groups = groupsOf(here, same ? [first.report] : [first.report, second.report]);
  const others = pairs.filter(({ ids }) => !samePair(ids, [a, b]));
  const title = comparison?.title ?? "Compare two companies";
  useTitle(`${title} | Greenwashing Detector`);

  // An address without two ids gets them, so it can be shared as it stands.
  useEffect(() => {
    if (!namesBoth(search)) navigate(address, { replace: true, state });
  }, [search, address, state]);

  const isShown = comparison !== null;
  useEffect(() => {
    if (isShown) rememberPair([a, b]);
  }, [isShown, a, b]);

  function change(ids) {
    changePair();
    navigate(compareAddress(...ids), { replace: true, state });
  }

  function clear() {
    const list = loadComparisons();
    heading.current.focus({ preventScroll: true });
    saveComparisons([]);
    notice("List cleared.", { label: "Undo", run: () => saveComparisons(list) });
  }

  const sides = comparison?.sides ??
    [first, second].map(answer => ({ answer, report: answer.report, name: answer.report?.company }));
  const missing = [first, second].map(answer => (answer.status === "loading" ? "Loading the report…" : "Pick a company"));

  return (
    <Page>
      <section className="page-head wrap">
        <p className="label">Side by side</p>
        <h1 tabIndex={-1} ref={heading}>{title}</h1>
        <p className="lead vs-say" role="status">{same ? "Pick two different ones." : comparison?.conclusion}</p>
      </section>
      <PickSides
        ids={comparison ? comparison.sides.map(side => side.report.id) : [a, b]}
        missing={missing}
        groups={groups}
        onChange={change}
      />
      {!same && <ScoreFields sides={sides} from={address} />}
      {comparison?.parts.length > 0 && <PartBars comparison={comparison} />}
      {comparison?.sides.every(side => side.report.score !== null) && (
        <section className="block wrap" aria-labelledby="more-title">
          <h2 id="more-title">More details</h2>
          <Fold id="findings" title="What we found on both"><BothFindings sides={comparison.sides} /></Fold>
        </section>
      )}
      {others.length > 0 && <ComparedBefore pairs={others} onClear={clear} />}
    </Page>
  );
}
