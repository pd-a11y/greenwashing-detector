// How it works: what the score means, where it comes from, what it leaves out.
// Everything is on the page at once, and every number comes from the same
// files the reports use.
import { Link } from "../router.jsx";
import { PAGE_LIMIT, TEXT_LIMIT, thousands } from "../lib/limits.js";
import { PARTS, PART_MAX } from "../lib/parts.js";
import { SAMPLES } from "../lib/samples.js";
import { useTitle } from "../lib/useTitle.js";
import { PartLevels } from "../components/how/PartLevels.jsx";
import { RelatedRules } from "../components/how/RelatedRules.jsx";
import { ScoreLimits } from "../components/how/ScoreLimits.jsx";
import { SourceWeight } from "../components/how/SourceWeight.jsx";
import { Page } from "../components/Shell.jsx";

const LEFT_OUT = [
  `It reads only the first ${thousands(PAGE_LIMIT)} characters of a page, or the first ${thousands(TEXT_LIMIT)} of a text someone gives it. When it was less, the report says so.`,
  "It reads up to five news articles, as short excerpts.",
  "It does not query company registries such as CDP or the EU emissions registry.",
  "Its topic check is built for English and German. Scores for other languages are untested.",
  "Two checks of the same company can give different scores.",
];

const CHECKED_ON = [...new Set(SAMPLES.map(sample => sample.date))].join(" and ");

export function HowItWorksPage() {
  useTitle("How it works | GreenCheck");
  return (
    <Page>
      <section className="page-head wrap">
        <h1>How it works</h1>
        <p className="lead">What the score means, where it comes from, and what it leaves out.</p>
      </section>

      <section className="block wrap how-first" id="score">
        <h2>What the score is</h2>
        <p className="body say">
          The score is the sum of five parts. Each part runs from 0 to {PART_MAX}, so the total runs
          from 0 to {PARTS.length * PART_MAX}. A higher number means a higher risk of greenwashing.
        </p>
        <ScoreLimits />
      </section>

      <PartLevels />
      <SourceWeight />

      <section className="block wrap" id="no-score">
        <h2>When there is no score</h2>
        <p className="body say">
          There is no score when the search can’t run or finds no page, when the page can’t be read
          and the search previews are too short to use, when the text is not about sustainability, or
          when every language model fails. A missing score is never shown as 0.
        </p>
      </section>

      <section className="block wrap" id="left-out">
        <h2>What it does not do</h2>
        <ul className="body lines" role="list">
          {LEFT_OUT.map(line => <li key={line}>{line}</li>)}
        </ul>
      </section>

      <section className="block wrap" id="samples">
        <h2>The sample reports</h2>
        <div className="body">
          <p className="say">
            The five sample reports were not made by a live check. On {CHECKED_ON} a language model
            collected the facts and checked them against the linked sources. It then scored the five
            parts three times on the same scale, each time without seeing the other scores. Each part
            shows the middle one.
          </p>
          <p><Link className="tap" to="/reports">See the sample reports</Link></p>
        </div>
      </section>

      <RelatedRules />
    </Page>
  );
}
