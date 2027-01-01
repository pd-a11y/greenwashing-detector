// /reports: the samples, the reports saved in this browser, and what the
// server has. Two of them can be picked and compared.
import { useMemo, useRef } from "react";
import { navigate, useLocation } from "../router.jsx";
import { LIVE_CHECKS } from "../config.js";
import { notice } from "../notice.js";
import {
  deleteLocalReport, findLocalReport, loadLocalHistory, onLocalHistoryChange, restoreLocalReport,
} from "../localHistory.js";
import { loadWatchlist, onWatchlistChange, saveWatchlist, toggleWatch } from "../watchlist.js";
import {
  pickedIds, reportsAddress, sampleRows, savedRows, serverRows, togglePick, watchNotes,
} from "../lib/reportRows.js";
import { useStored } from "../lib/stored.js";
import { useTitle } from "../lib/useTitle.js";
import { Page } from "../components/Shell.jsx";
import { CompareTray } from "../components/reports/CompareTray.jsx";
import { SampleGroup, SavedGroup, ServerGroup } from "../components/reports/ReportGroups.jsx";
import { linkId, pickId } from "../components/reports/ReportRow.jsx";
import { useServerList } from "../components/reports/useServerList.js";

const LEAD = "Open a report. To compare two companies, tick two boxes. 0 is best, 100 is worst.";

const focusOn = id => document.getElementById(id)?.focus({ preventScroll: true });
/** For something that is only drawn after the next change. */
const focusSoon = id => requestAnimationFrame(() => focusOn(id));

export function ReportsPage() {
  useTitle("Reports | Greenwashing Detector");
  const { search, state } = useLocation();
  const history = useStored(loadLocalHistory, onLocalHistoryChange);
  const watchlist = useStored(loadWatchlist, onWatchlistChange);
  const server = useServerList();
  const savedHeading = useRef(null);

  const samples = useMemo(() => sampleRows(), []);
  const saved = useMemo(() => (LIVE_CHECKS ? savedRows(history) : []), [history]);
  const others = useMemo(() => serverRows(server.results, saved), [server.results, saved]);
  const notes = useMemo(() => watchNotes(watchlist, [...saved, ...others]), [watchlist, saved, others]);

  // An id in the address that no list has, such as a report that was deleted, is left out.
  const rows = [...samples, ...saved, ...others];
  const pickedRows = pickedIds(search).map(id => rows.find(row => row.id === id)).filter(Boolean);
  const picked = pickedRows.map(row => row.id);
  const pick = ids => navigate(reportsAddress(ids), { replace: true, state });

  function clear() {
    focusOn(pickId(picked[picked.length - 1]));
    pick([]);
  }

  function remove(row, next) {
    const copy = findLocalReport(row.id);
    // Then it moves to the third list, and the notice says why.
    const onServer = server.results.some(item => String(item?.job_id) === row.id);
    if (next) focusOn(linkId(next.id));
    else savedHeading.current.focus({ preventScroll: true });
    deleteLocalReport(row.id);
    notice(onServer ? "Report deleted. The server still has a copy." : "Report deleted.", {
      label: "Undo",
      run() {
        restoreLocalReport(copy);
        focusSoon(linkId(row.id));
      },
    });
  }

  function stopWatching({ entry }, row) {
    if (row) focusOn(linkId(row.id));
    else savedHeading.current.focus({ preventScroll: true });
    saveWatchlist(toggleWatch(loadWatchlist(), entry));
    notice(`Stopped watching ${entry.company_name}.`, {
      label: "Undo",
      run: () => saveWatchlist([...loadWatchlist(), entry]),
    });
  }

  const lists = {
    picked,
    onPick: id => pick(togglePick(picked, id)),
    from: `/reports${search}`,
    notes,
    onStop: stopWatching,
  };
  // Until the server has answered, a company without a row may still get one.
  const watchedOnly = server.loading ? [] : notes.filter(note => !note.row);

  return (
    <>
      <Page>
        <section className="page-head wrap">
          <p className="label">{LIVE_CHECKS ? "Examples and your own checks" : "Five companies"}</p>
          <h1>Reports</h1>
          <p className="lead">{LEAD}</p>
        </section>
        <SampleGroup rows={samples} lists={lists} />
        {LIVE_CHECKS && (
          <>
            <SavedGroup rows={saved} watchedOnly={watchedOnly} lists={lists} onDelete={remove} heading={savedHeading} />
            <ServerGroup rows={others} server={server} lists={lists} />
          </>
        )}
      </Page>
      <CompareTray picked={pickedRows} onClear={clear} />
    </>
  );
}
