// The five parts with their question and the three levels of the scale. On a
// wide screen the levels stand in columns, so they can be compared across; on
// a phone each level carries its own label.
import { PARTS, TONES, partLevel } from "../../lib/parts.js";

const POINTS = PARTS[0].levels.map(([at]) => at);

export function PartLevels() {
  return (
    <>
      <div className="row row-head">
        <div className="three heads" aria-hidden="true">
          {POINTS.map(at => (
            <p className={TONES[partLevel(at)]} key={at}><b>{at}</b> {partLevel(at)}</p>
          ))}
        </div>
      </div>
      <ul className="rows under-heads" role="list">
        {PARTS.map(part => (
          <li className="row" key={part.key}>
            <div>
              <h4>{part.name}</h4>
              <p className="question">{part.question}</p>
            </div>
            <ul className="three" role="list">
              {part.levels.map(([at, meaning]) => (
                <li key={at}>
                  <span className="at"><b className={`tag ${TONES[partLevel(at)]}`}>{at}, {partLevel(at)}</b></span>{" "}
                  <span>{meaning}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </>
  );
}
