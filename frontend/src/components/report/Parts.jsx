// "How the 74 adds up": one row per part, in the order of the bar.
import { useState } from "react";
import { PART_LIMITS, PART_MAX, sumNote, TONES } from "../../lib/parts.js";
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

function PartRow({ part, report }) {
  const [open, setOpen] = useState(false);
  const id = `scale-${part.key}`;
  return (
    <li className="part" id={`part-${part.key}`}>
      <div className="p-name">
        <h3>{part.name}</h3>
        <p>{part.question}</p>
      </div>
      <div className="p-why">
        {part.reason && <p>{part.reason}</p>}
        <SourceLinks report={report} numbers={part.sources} />
        <button
          className="quiet-btn scale-btn"
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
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

export function Parts({ report }) {
  const isBare = report.score !== null && report.parts.every(part => part.score === null);
  return (
    <section className="adds wrap" id="adds-up">
      <h2>{report.addsUp ? `How the ${report.score} adds up` : "The five parts"}</h2>
      <p className="intro">
        Each part runs from 0 to {PART_MAX}. It is low from 0 to {PART_LIMITS.low}, medium
        from {PART_LIMITS.low + 1} to {PART_LIMITS.medium}, high from {PART_LIMITS.medium + 1} to {PART_MAX}.
        {isBare && ` ${sumNote(report)}`}
      </p>
      <ol className="parts" role="list">
        {report.parts.map(part => <PartRow part={part} report={report} key={part.key} />)}
      </ol>
      {report.addsUp && (
        <div className="total">
          <p>Together</p>
          <p className={`p-score ${TONES[report.level]}`}><b>{report.score}</b><span>of 100, {report.level}</span></p>
        </div>
      )}
    </section>
  );
}
