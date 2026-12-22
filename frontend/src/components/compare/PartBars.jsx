// The five parts of two reports. On a wide page the bars grow away from the
// names in the middle, on a phone they lie one above the other. The words are
// the same for a screen reader.
import { PART_MAX, TONES } from "../../lib/parts.js";

function Side({ name, score: { score, level } }) {
  return (
    <div className="vs-side">
      <p className="vs-points">
        <span className="vs-who">{name}</span><span className="vh">: </span>
        {score === null ? <span className="vs-mark">Not scored</span> : (
          <span className="vs-mark"><b>{score}</b><span className="vh">, </span> <span className="vs-level">{level}</span></span>
        )}
      </p>
      {score !== null && (
        <div className="vs-track" aria-hidden="true">
          <div className={TONES[level]} style={{ width: `${(score / PART_MAX) * 100}%` }} />
        </div>
      )}
    </div>
  );
}

export function PartBars({ comparison }) {
  const { sides, parts, caution, plus } = comparison;
  return (
    <section className="vs-parts wrap">
      <h2>The five parts</h2>
      <p className="intro">Each part runs from 0 to {PART_MAX}. A higher number is worse. {plus}</p>
      {caution && <p className="say vs-caution">{caution}</p>}
      <div className="vs-heads" aria-hidden="true">{sides.map((side, index) => <p key={index}>{side.name}</p>)}</div>
      <ul role="list">
        {parts.map(part => (
          <li className="vs-part" key={part.key}>
            <h3>{part.name}</h3>
            <Side name={sides[0].name} score={part.scores[0]} />
            <Side name={sides[1].name} score={part.scores[1]} />
            <p className="vs-gap">
              {part.difference ? <><span className="vh">Difference: </span>{part.difference}</> : "Left out"}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
