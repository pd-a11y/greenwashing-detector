// Where low, medium and high begin. Each field is as wide as its share of the 100.
import { SCORE_LIMITS, SCORE_MAX, TONES, riskWord } from "../../lib/parts.js";

const { low, medium } = SCORE_LIMITS;
const STRETCHES = [
  { level: "low", from: 0, to: low, share: low },
  { level: "medium", from: low + 1, to: medium, share: medium - low },
  { level: "high", from: medium + 1, to: SCORE_MAX, share: SCORE_MAX - medium },
];

export const ScoreLimits = () => (
  <ul className="total-scale" role="list">
    {STRETCHES.map(({ level, from, to, share }) => (
      <li className={TONES[level]} style={{ "--share": `${share}%` }} key={level}>
        <span className="range">{from} <i>to</i> {to}</span>{" "}
        <span className="level">{riskWord(to)}</span>
      </li>
    ))}
  </ul>
);
