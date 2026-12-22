// How a source gets its weight: the sum, and the range each type is kept in.
import { SOURCE_KINDS, WEIGHT_SHARES, twoDecimals } from "../../lib/weights.js";

/** "A news article" → "News article" */
const kindName = one => one.replace(/^An? (.)/, (whole, first) => first.toUpperCase());
const percent = value => `${value * 100}%`;

/** The ranges as numbers, and drawn on a line from 0 to 1. */
function Ranges() {
  return (
    <table className="ranges">
      <thead>
        <tr>
          <th scope="col">Type of source</th>
          <th scope="col">Range</th>
          <td className="ruler" aria-hidden="true"><span>0</span><span>1</span></td>
        </tr>
      </thead>
      <tbody>
        {Object.values(SOURCE_KINDS).map(({ one, range: [from, to] }) => (
          <tr key={one}>
            <th scope="row">{kindName(one)}</th>
            <td>{twoDecimals(from)} to {twoDecimals(to)}</td>
            <td className="ruler" aria-hidden="true">
              <div className="line">
                <div className="reach" style={{ left: percent(from), width: percent(to - from) }} />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function SourceWeight() {
  const { reliability, recency, relevance } = WEIGHT_SHARES;
  return (
    <section className="block wrap" id="weight">
      <h2>How a source is weighed</h2>
      <div className="body">
        <p className="formula">
          <span>Weight = reliability × {twoDecimals(reliability)}</span>{" "}
          <span>+ recency × {twoDecimals(recency)}</span>{" "}
          <span>+ relevance × {twoDecimals(relevance)}.</span>
        </p>
        <p>The result is kept inside a range that depends on the type of source.</p>
        <Ranges />
        <p>Reliability and recency follow fixed rules. The language model judges only relevance.</p>
        <p>The weight ranks the sources. It does not change the score.</p>
      </div>
    </section>
  );
}
