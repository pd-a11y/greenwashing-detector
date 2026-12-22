// Where low, medium and high begin, for the total and for one part. Both bars
// are drawn like the ones in a report, and their limits fall in line.
import { PARTS, PART_LIMITS, PART_MAX, SCORE_LIMITS, TONES, riskWord } from "../../lib/parts.js";

/** The three stretches of a scale, each with its share of the whole. */
function stretches({ low, medium }, max) {
  return [
    { level: "low", from: 0, to: low, share: low / max },
    { level: "medium", from: low + 1, to: medium, share: (medium - low) / max },
    { level: "high", from: medium + 1, to: max, share: (max - medium) / max },
  ];
}

const TOTAL = stretches(SCORE_LIMITS, PARTS.length * PART_MAX);
const ONE_PART = stretches(PART_LIMITS, PART_MAX);

function Scale({ name, zones, className, word }) {
  return (
    <div className={`scale ${className}`}>
      <p className="scale-name">{name}</p>
      <ul className="stretches" role="list">
        {zones.map(zone => (
          <li className={TONES[zone.level]} style={{ "--share": `${zone.share * 100}%` }} key={zone.level}>
            <span className="range">{zone.from} <i>to</i> {zone.to}</span>{" "}
            <span className="level">{word(zone)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ScoreLimits() {
  return (
    <div className="limits">
      <Scale name="The total" zones={TOTAL} className="total-scale" word={zone => riskWord(zone.to)} />
      <Scale name="One part" zones={ONE_PART} className="part-scale" word={zone => zone.level} />
    </div>
  );
}
