// The five parts of two reports. On a wide page the bars grow away from the
// names in the middle, on a phone they lie one above the other. The words are
// the same for a screen reader.
import { PARTS, PART_MAX, TONES } from "../../lib/parts.js";

const QUESTIONS = Object.fromEntries(PARTS.map(part => [part.key, part.question]));

function Side({ name, score: { score, level } }) {
  return (
    <div className={`vs-side ${level ? TONES[level] : ""}`}>
      <p className="vs-points">
        <span className="vs-who">{name}</span><span className="vh">: </span>
        {score === null ? <span className="vs-mark">Not scored</span> : (
          <span className="vs-mark"><b>{score}</b><span className="vh">, </span> <span className="vs-level">{level}</span></span>
        )}
      </p>
      {score !== null && (
        <div className="vs-track" aria-hidden="true">
          <div style={{ width: `${(score / PART_MAX) * 100}%` }} />
        </div>
      )}
    </div>
  );
}

export function PartBars({ comparison }) {
  const { sides, parts, caution } = comparison;
  return (
    <section className="block vs-parts wrap">
      <h2>Where they differ</h2>
      <p className="intro"><span className="on-screen">A longer bar is worse. </span>0 is best, {PART_MAX} is worst.</p>
      {caution && <p className="say vs-caution">{caution}</p>}
      <div className="vs-bars">
        <div className="vs-heads" aria-hidden="true">{sides.map((side, index) => <p key={index}>{side.name}</p>)}</div>
        <ul role="list">
          {parts.map(part => (
            <li className="vs-part" key={part.key}>
              <div className="vs-what"><h3>{part.name}</h3><p>{QUESTIONS[part.key]}</p></div>
              <Side name={sides[0].name} score={part.scores[0]} />
              <Side name={sides[1].name} score={part.scores[1]} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
