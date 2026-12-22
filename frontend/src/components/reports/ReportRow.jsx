// One report in a list. The link covers the whole row; the checkbox and the
// buttons lie on top of it.
import { Link, navigate } from "../../router.jsx";
import { riskWord, TONES } from "../../lib/parts.js";
import { MiniBar } from "../ScoreBar.jsx";

/** The form in the tray. Enter on a checkbox compares, as in any form. */
export const PICK_FORM = "compare-picks";

export const linkId = id => `report-${id}`;
export const pickId = id => `pick-${id}`;

/** A provisional score has no colour in its report, so it has none here. */
const toneOf = row => {
  if (row.score === null) return "none";
  return row.provisional ? "outline" : TONES[row.level];
};

/** In a narrow row the line breaks before or after the date, never inside it. */
const keepTogether = when => when.replace(/(\d+) (\S+) (\d{4})/, "$1\u00a0$2\u00a0$3");

export function ReportRow({ row, picked, onPick, onDelete, from, children }) {
  const isCheck = row.time !== null;
  // Two checks of one company have the same name, so the date tells them apart.
  const whenId = isCheck ? `when-${row.id}` : undefined;
  return (
    <li className="r-row">
      <label className="r-pick">
        <input
          type="checkbox"
          id={pickId(row.id)}
          form={PICK_FORM}
          checked={picked}
          aria-describedby={whenId}
          onChange={() => onPick(row.id)}
        />
        <span className="vh">Pick {row.company} to compare</span>
      </label>
      <Link className="r-name" id={linkId(row.id)} to={row.path} state={{ from }} aria-describedby={whenId}>
        {row.company}
      </Link>
      <p className={`r-score ${toneOf(row)}`}>
        {row.score !== null && <b>{row.score}</b>} <span>{riskWord(row.score)}</span>
      </p>
      <MiniBar parts={row.parts} score={row.score} />
      <p className="r-when">
        <span id={whenId}>
          {row.when ? keepTogether(row.when) : "No date"}
          {row.provisional && <span className="prov">Provisional score</span>}
        </span>
        {onDelete && (
          <button className="quiet-btn" type="button" onClick={onDelete}>
            Delete<span className="vh"> the report on {[row.company, row.when].filter(Boolean).join(", ")}</span>
          </button>
        )}
      </p>
      {children}
    </li>
  );
}

/** What changed since a company was watched, and the two things to do about it. */
export function WatchNote({ note, onStop }) {
  const company = note.entry.company_name;
  return (
    <p className="r-watch">
      <b>{note.text}</b>
      <button
        className="quiet-btn"
        type="button"
        onClick={() => navigate("/check", { state: { company, start: true } })}
      >
        Check again<span className="vh"> {company}</span>
      </button>
      <button className="quiet-btn" type="button" onClick={onStop}>
        Stop watching<span className="vh"> {company}</span>
      </button>
    </p>
  );
}

/** A watched company that has no report in any of the lists. */
export function WatchedRow({ note, onStop }) {
  return (
    <li className="r-row">
      <p className="r-name">{note.entry.company_name}</p>
      <WatchNote note={note} onStop={onStop} />
    </li>
  );
}
