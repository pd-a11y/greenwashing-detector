// "How we got 74": one row per part, in the order of the bar.
import { useOpen } from "../../router.jsx";
import { PART_MAX, sumNote, TONES } from "../../lib/parts.js";
import { ScoreBar } from "../ScoreBar.jsx";
import { WordNotes } from "../WordNotes.jsx";
import { SourceLinks } from "./SourceLinks.jsx";

/** The three levels of the scale, with this company put between them. */
function Levels({ part, company, id, hidden }) {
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
  return <ol className="levels" id={id} role="list" hidden={hidden}>{rows}</ol>;
}

function PartRow({ part, report, explain }) {
  const id = `scale-${part.key}`;
  const [open, toggle] = useOpen(id);
  return (
    <li className="part" id={`part-${part.key}`}>
      <div className="p-name">
        <h4>{part.name}</h4>
        <p>{part.question}</p>
      </div>
      <div className="p-why">
        {part.reason && <p>{part.reason}</p>}
        <WordNotes words={explain(part.reason)} />
        <SourceLinks report={report} numbers={part.sources} />
        <button
          className="quiet-btn scale-btn"
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={toggle}
        >
          {open ? "Hide the scale" : "Show the scale"}
          <span className="vh"> for {part.name.toLowerCase()}</span>
        </button>
      </div>
      <p className={`p-score ${part.level ? TONES[part.level] : ""}`}>
        {part.score === null
          ? <span>Not scored</span>
          : <><b>{part.score}</b><span>of {PART_MAX}, {part.level}</span></>}
      </p>
      <Levels part={part} company={report.company} id={id} hidden={!open} />
    </li>
  );
}

/** @param explain gives the hard words of a text that were not explained above, see newWords() */
export function Parts({ report, explain }) {
  const isBare = report.parts.every(part => part.score === null);
  return (
    <div className="adds">
      <p className="intro">
        {report.score !== null && `${sumNote(report)} `}
        Each part gets 0 to {PART_MAX} points. 0 is best.
      </p>
      {!isBare && <ScoreBar parts={report.parts} score={report.score} />}
      <ol className="parts" role="list">
        {report.parts.map(part => <PartRow part={part} report={report} explain={explain} key={part.key} />)}
      </ol>
      {report.addsUp && (
        <div className="total">
          <p>Together</p>
          <p className={`p-score ${TONES[report.level]}`}><b>{report.score}</b><span>of 100, {report.level}</span></p>
        </div>
      )}
    </div>
  );
}
