// The score on a half circle from 0 to 100, with low, medium and high as three
// stretches. It answers the first question about a number: is that a lot?
import { SCORE_LIMITS, SCORE_MAX } from "../lib/parts.js";

const MIDDLE = { x: 140, y: 144 };
const RADIUS = 108;
const { low, medium } = SCORE_LIMITS;
const STRETCHES = [["ok", 0, low], ["warn", low, medium], ["bad", medium, SCORE_MAX]];

/** Where a value stands, `radius` away from the middle: 0 is on the left, 100 on the right. */
function place(value, radius = RADIUS) {
  const angle = Math.PI * (1 - value / SCORE_MAX);
  return {
    x: Number((MIDDLE.x + radius * Math.cos(angle)).toFixed(2)),
    y: Number((MIDDLE.y - radius * Math.sin(angle)).toFixed(2)),
  };
}

/** Never more than half a circle, so always the short way round. */
function arc(from, to) {
  const [start, end] = [place(from), place(to)];
  return `M ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 0 1 ${end.x} ${end.y}`;
}

const Line = ({ at, from, to, ...rest }) => {
  const [start, end] = [place(at, from), place(at, to)];
  return <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} {...rest} />;
};

const Limit = ({ at }) => {
  const { x, y } = place(at, RADIUS + 20);
  return <text x={x} y={y + 4}>{at}</text>;
};

/**
 * @param tone     the colour of the result, or nothing for a score that only is a first impression
 * @param children what stands in the middle
 */
export function Gauge({ score, tone, children }) {
  return (
    <div className="gauge">
      <svg viewBox="0 0 280 168" width="280" height="168" aria-hidden="true">
        {STRETCHES.map(([name, from, to]) => <path className={`g-pale ${name}`} d={arc(from, to)} key={name} />)}
        {tone && score > 0 && <path className={`g-mine ${tone}`} d={arc(0, score)} />}
        {[low, medium].map(at => (
          <g key={at}>
            <Line className="g-limit" at={at} from={RADIUS - 8} to={RADIUS + 8} />
            <Limit at={at} />
          </g>
        ))}
        <text x={MIDDLE.x - RADIUS} y="164">0</text>
        <text x={MIDDLE.x + RADIUS} y="164">{SCORE_MAX}</text>
        <Line className="g-needle" at={score} from={RADIUS - 26} to={RADIUS + 9} />
      </svg>
      {children}
    </div>
  );
}
