// "How we got 53": one row with a bar for each of the five parts. Why a part
// has its points opens on demand.
import { useOpen } from "../../router.jsx";
import { PART_LIMITS, PART_MAX, SCORE_MAX, sumNote, TONES } from "../../lib/parts.js";
import { WordNotes } from "../WordNotes.jsx";
import { SourceLinks } from "./SourceLinks.jsx";

const share = points => `${(points / PART_MAX) * 100}%`;

/** The three levels of the scale, with this company put between them. */
function Levels({ part, company }) {
  const mine = part.score === null ? null : (
    <li className="mine" key="mine">
      <span className="at"><span className={TONES[part.level]}>{part.score}</span></span>
      <span>{company}</span>
    </li>
  );
  const rows = part.levels.map(([at, meaning]) => (
    <li key={at}><span className="at">{at}</span><span>{meaning}</span></li>
  ));
  if (mine) {
    const before = part.levels.filter(([at]) => at <= part.score).length;
    rows.splice(before, 0, mine);
  }
  return <ol className="levels" role="list">{rows}</ol>;
}

/** What the button asks: "Why 12?" only when somebody wrote down a reason. */
const questionOf = ({ score, reason }) => {
  if (score === null) return "What the points mean";
  return reason ? `Why ${score}?` : `What ${score} means`;
};

function PartRow({ part, report, explain }) {
  const id = `why-${part.key}`;
  const [open, toggle] = useOpen(id);
  return (
    <li className={`part ${part.level ? TONES[part.level] : ""}`} id={`part-${part.key}`}>
      <div className="p-name">
        <h3>{part.name}</h3>
        <p>{part.question}</p>
        <button className="tap" type="button" aria-expanded={open} aria-controls={id} onClick={toggle}>
          {questionOf(part)}<span className="vh"> {part.name}</span>
        </button>
      </div>
      <div className="p-bar" aria-hidden="true">
        {part.score !== null && <span style={{ width: share(part.score) }} />}
        <i style={{ left: share(PART_LIMITS.low) }} />
        <i style={{ left: share(PART_LIMITS.medium) }} />
      </div>
      <p className="p-score">
        {part.score === null ? "Not scored" : <><b>{part.score}</b> of {PART_MAX}<span>{part.level}</span></>}
      </p>
      <div className="p-why" id={id} hidden={!open}>
        {part.reason && <p>{part.reason}</p>}
        <WordNotes words={explain(part.reason)} />
        <SourceLinks report={report} numbers={part.sources} />
        <Levels part={part} company={report.company} />
      </div>
    </li>
  );
}

/** @param explain gives the hard words of a text that were not explained above, see newWords() */
export function Parts({ report, explain }) {
  const { score, addsUp, level, parts } = report;
  // Nothing was stored for any of them, so there is nothing to list.
  if (parts.every(part => part.score === null)) return <p className="say parts-note">{sumNote(report)}</p>;
  return (
    <>
      {!addsUp && <p className="say parts-note">{sumNote(report)}</p>}
      <ol role="list">
        {parts.map(part => <PartRow part={part} report={report} explain={explain} key={part.key} />)}
      </ol>
      {addsUp && (
        <div className={`total ${TONES[level]}`}>
          <p>Together</p>
          <p className="p-score"><b>{score}</b> of {SCORE_MAX}<span>{level}</span></p>
        </div>
      )}
    </>
  );
}
