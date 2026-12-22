// The three groups of the Reports page: samples, saved here, on the server.
import { useEffect, useRef } from "react";
import { Link } from "../../router.jsx";
import { LOCAL_HISTORY_LIMIT } from "../../localHistory.js";
import { ReportRow, WatchNote, WatchedRow } from "./ReportRow.jsx";

function Group({ id, title, intro, heading, children }) {
  return (
    <section className="r-group wrap" aria-labelledby={id}>
      <h2 id={id} tabIndex={-1} ref={heading}>{title}</h2>
      {intro && <p className="intro">{intro}</p>}
      {children}
    </section>
  );
}

/** What the columns hold. A screen reader hears it in the row itself, a phone has no columns. */
function Columns({ rows }) {
  return (
    <div className="r-head" aria-hidden="true">
      <span>Company</span>
      <span>Score</span>
      {rows.some(row => row.parts.length > 0) && <span>The five parts</span>}
    </div>
  );
}

/** `lists` is what every group needs to know: { picked, onPick, from, notes, onStop }. */
function Rows({ rows, lists, onDelete, children }) {
  const { picked, onPick, from, notes, onStop } = lists;
  const noteOf = row => {
    const note = notes.find(item => item.row === row);
    return note && <WatchNote note={note} onStop={() => onStop(note, row)} />;
  };
  return (
    <>
      {rows.length > 0 && <Columns rows={rows} />}
      <ul className="r-rows" role="list">
        {rows.map((row, index) => (
          <ReportRow
            key={row.id}
            row={row}
            picked={picked.includes(row.id)}
            onPick={onPick}
            onDelete={onDelete && (() => onDelete(row, rows[index + 1]))}
            from={from}
          >
            {noteOf(row)}
          </ReportRow>
        ))}
        {children}
      </ul>
    </>
  );
}

export function SampleGroup({ rows, lists }) {
  return <Group id="samples" title="Sample reports"><Rows rows={rows} lists={lists} /></Group>;
}

const FULL = `This browser keeps the last ${LOCAL_HISTORY_LIMIT} reports.`;

/** `watchedOnly` are watched companies without a row in any group. They can be stopped here. */
export function SavedGroup({ rows, watchedOnly, lists, onDelete, heading }) {
  return (
    <Group id="saved" title="Saved in this browser" intro={rows.length >= LOCAL_HISTORY_LIMIT ? FULL : null} heading={heading}>
      {rows.length === 0 && (
        <div className="r-none">
          <p>Reports you run will be saved here, in this browser.</p>
          <p><Link className="tap" to="/check">Check a company</Link></p>
        </div>
      )}
      {rows.length + watchedOnly.length > 0 && (
        <Rows rows={rows} lists={lists} onDelete={onDelete}>
          {watchedOnly.map(note => (
            <WatchedRow key={note.entry.company_name} note={note} onStop={() => lists.onStop(note, null)} />
          ))}
        </Rows>
      )}
    </Group>
  );
}

export function ServerGroup({ rows, server, lists }) {
  const heading = useRef(null);
  const asked = useRef(false);
  const { failed, loading, again } = server;

  // "Try again" goes away when it worked, so the focus moves on to the list.
  useEffect(() => {
    if (!asked.current || failed || loading) return;
    asked.current = false;
    (heading.current || document.getElementById("main")).focus({ preventScroll: true });
  }, [failed, loading]);

  function tryAgain() {
    if (loading) return;
    asked.current = true;
    again();
  }

  if (failed) {
    return (
      <p className="r-failed wrap">
        <span role="status">
          {loading ? "Loading the list from the server…" : "The list from the server could not be loaded."}
        </span>
        <button className="quiet-btn" type="button" aria-disabled={loading || undefined} onClick={tryAgain}>
          Try again
        </button>
      </p>
    );
  }
  if (rows.length === 0) return null;
  return (
    <Group
      id="on-server"
      title="Also on the server"
      intro="The last ten reports made on this server, whoever ran them."
      heading={heading}
    >
      <Rows rows={rows} lists={lists} />
    </Group>
  );
}
