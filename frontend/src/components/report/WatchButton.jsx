// Watching a company: its next report is compared with this one.
import { useState } from "react";
import { notice } from "../../notice.js";
import { isWatched, loadWatchlist, saveWatchlist, toggleWatch, watchSnapshot } from "../../watchlist.js";

export function WatchButton({ report }) {
  const [watching, setWatching] = useState(() => isWatched(loadWatchlist(), report.company));

  function toggle() {
    const list = saveWatchlist(toggleWatch(loadWatchlist(), watchSnapshot(report)));
    const now = isWatched(list, report.company);
    setWatching(now);
    notice(now
      ? `Watching ${report.company}. After the next check, Reports shows what changed.`
      : `Stopped watching ${report.company}.`);
  }

  return (
    <button className="quiet-btn" type="button" onClick={toggle}>
      {watching ? "Stop watching" : "Watch"}
    </button>
  );
}
