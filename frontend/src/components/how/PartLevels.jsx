// The five parts with their question and the three levels of the scale.
import { PARTS, TONES, partLevel } from "../../lib/parts.js";

export function PartLevels() {
  return (
    <ul className="rows" role="list">
      {PARTS.map(part => (
        <li className="row" key={part.key}>
          <div>
            <h4>{part.name}</h4>
            <p className="question">{part.question}</p>
          </div>
          <ul className="three" role="list">
            {part.levels.map(([at, meaning]) => (
              <li className={TONES[partLevel(at)]} key={at}>
                <span className="at"><b>{at}</b>, {partLevel(at)}</span>{" "}
                <span>{meaning}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
