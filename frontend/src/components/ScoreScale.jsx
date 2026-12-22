// The score on a line from 0 to 100, with low, medium and high as three
// stretches. It answers the first question about a number: is that a lot?
import { SCORE_LIMITS, SCORE_MAX } from "../lib/parts.js";

const { low, medium } = SCORE_LIMITS;
const STRETCHES = [
  { name: "Low risk", tone: "mint", share: low },
  { name: "Medium risk", tone: "yellow", share: medium - low },
  { name: "High risk", tone: "coral", share: SCORE_MAX - medium },
];

export function ScoreScale({ company, score }) {
  return (
    <div className="scale-100" style={{ "--at": score }}>
      <p className={score > 50 ? "scale-mine before" : "scale-mine"} aria-hidden="true">{company}, {score}</p>
      <div className="scale-line" aria-hidden="true">
        {STRETCHES.map(({ name, tone, share }) => <span className={tone} style={{ width: `${share}%` }} key={name} />)}
      </div>
      <div className="scale-names" aria-hidden="true">
        {STRETCHES.map(({ name, share }) => <p style={{ width: `${share}%` }} key={name}>{name}</p>)}
      </div>
      <p className="scale-say">0 is best, {SCORE_MAX} is worst.</p>
    </div>
  );
}
