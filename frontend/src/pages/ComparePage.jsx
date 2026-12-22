// /compare?a=bp&b=patagonia: two reports side by side.
import { useEffect, useMemo } from "react";
import { navigate, useLocation } from "../router.jsx";
import { LIVE_CHECKS } from "../config.js";
import { loadLocalHistory, onLocalHistoryChange } from "../localHistory.js";
import { compareReports } from "../lib/compare.js";
import {
  compareAddress, comparedIds, rowOf, rowOptions, sampleRows, savedRows,
} from "../lib/reportRows.js";
import { sampleBySlug } from "../lib/samples.js";
import { useStored } from "../lib/stored.js";
import { useReport } from "../lib/useReport.js";
import { useTitle } from "../lib/useTitle.js";
import { Page } from "../components/Shell.jsx";
import { BothFindings } from "../components/compare/BothFindings.jsx";
import { PartBars } from "../components/compare/PartBars.jsx";
import { PickSides } from "../components/compare/PickSides.jsx";
import { ScoreFields } from "../components/compare/ScoreFields.jsx";

/** With live checks off only the samples have an address. */
const allowed = id => (LIVE_CHECKS || sampleBySlug(id) ? id : null);

/** Every report that can be picked. One that is open but in no list comes last. */
function useGroups(open) {
  const history = useStored(loadLocalHistory, onLocalHistoryChange);
  const samples = useMemo(() => sampleRows(), []);
  const saved = useMemo(() => (LIVE_CHECKS ? savedRows(history) : []), [history]);
  const listed = new Set([...samples, ...saved].map(row => row.id));
  const others = open.filter(report => report && !listed.has(report.id)).map(report => rowOf(report));
  return [["Sample reports", samples], ["Saved in this browser", saved], ["On the server", others]]
    .filter(([, rows]) => rows.length > 0)
    .map(([name, rows]) => ({ name, options: rowOptions(rows) }));
}

export function ComparePage() {
  const { path, search, state } = useLocation();
  const [a, b] = comparedIds(search);
  const address = compareAddress(a, b);
  const first = useReport(allowed(a));
  const second = useReport(allowed(b));
  const same = a === b;
  const comparison = useMemo(
    () => (!same && first.report && second.report ? compareReports(first.report, second.report) : null),
    [same, first.report, second.report],
  );
  const groups = useGroups(same ? [first.report] : [first.report, second.report]);
  const title = comparison?.title ?? "Compare two reports";
  useTitle(`${title} | GreenCheck`);

  // An address without two ids gets them, so it can be shared as it stands.
  useEffect(() => {
    if (`${path}${search}` !== address) navigate(address, { replace: true, state });
  }, [path, search, address, state]);

  const sides = comparison?.sides ??
    [first, second].map(answer => ({ answer, report: answer.report, name: answer.report?.company }));
  const missing = [first, second].map(answer => (answer.status === "loading" ? "Loading the report…" : "Pick a report"));

  return (
    <Page>
      <section className="page-head wrap">
        <h1>{title}</h1>
        <p className="verdict vs-say" role="status">{same ? "Pick two different reports." : comparison?.conclusion}</p>
      </section>
      <PickSides
        ids={comparison ? comparison.sides.map(side => side.report.id) : [a, b]}
        missing={missing}
        groups={groups}
        onChange={ids => navigate(compareAddress(...ids), { replace: true, state })}
      />
      {!same && <ScoreFields sides={sides} from={address} />}
      {comparison?.parts.length > 0 && <PartBars comparison={comparison} />}
      {comparison?.sides.every(side => side.report.score !== null) && <BothFindings sides={comparison.sides} />}
    </Page>
  );
}
