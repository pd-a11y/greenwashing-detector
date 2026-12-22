// The five sample reports as five coloured fields, below the search field.
import { riskWord, TONES } from "../lib/parts.js";
import { SAMPLES } from "../lib/samples.js";
import { Link } from "../router.jsx";

const MADE_ON = [...new Set(SAMPLES.map(sample => sample.date))].join(" and ");

/** @param from the page this is on, so a report leads back to it */
export function SampleStrip({ from }) {
  return (
    <section className="reports-strip" aria-labelledby="samples-title" id="samples">
      <h2 className="wrap" id="samples-title">Or pick one of these five</h2>
      <ul className="strip" role="list">
        {SAMPLES.map(({ id, company, about, score, level, path }) => (
          <li key={id}>
            <Link className={TONES[level]} to={path} state={{ from }}>
              <span className="co">{company}</span>
              <span className="what">{about.what}</span>
              <span className="num">{score}</span>
              <span className="risk">{riskWord(score)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="wrap strip-note">
        0 is best, 100 is worst. These five are examples from {MADE_ON}, not live checks.
      </p>
    </section>
  );
}
