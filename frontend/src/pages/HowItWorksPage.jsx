// How it works: what the number means and what it is made of. That is all most
// readers need. How the points are given, what is left out, the rules and the
// code open on demand. Every number comes from the same files the reports use.
import { Link } from "../router.jsx";
import { REPO_URL } from "../config.js";
import { FACTS } from "../lib/facts.js";
import { PAGE_LIMIT, TEXT_LIMIT, thousands } from "../lib/limits.js";
import { PARTS, PART_LIMITS, PART_MAX } from "../lib/parts.js";
import { SAMPLES } from "../lib/samples.js";
import { useTitle } from "../lib/useTitle.js";
import { Fold } from "../components/Fold.jsx";
import { PartLevels } from "../components/how/PartLevels.jsx";
import { RelatedRules } from "../components/how/RelatedRules.jsx";
import { ScoreLimits } from "../components/how/ScoreLimits.jsx";
import { SourceWeight } from "../components/how/SourceWeight.jsx";
import { Page } from "../components/Shell.jsx";

const KEEP_IN_MIND = [
  "An AI gives the points. It can be wrong, and two checks of one company can give different numbers.",
  "It reads up to three pages of the company and a few news articles. It does not read everything.",
  "A low number does not prove that a company is green. It means we found little to question.",
];

const LEFT_OUT = [
  `It reads only the first ${thousands(PAGE_LIMIT)} characters of the company’s own pages, or the first ${thousands(TEXT_LIMIT)} of a text someone gives it. The report says so when something was left out.`,
  "It does not look for reports that a company publishes as a PDF. You can upload one yourself.",
  "It reads up to five news articles, as short excerpts.",
  "It does not search company registries such as CDP or the EU emissions registry.",
  "It is built for English and German texts. Scores for other languages are untested.",
];

const CHECKED_ON = [...new Set(SAMPLES.map(sample => sample.date))].join(" and ");

export function HowItWorksPage() {
  useTitle("How it works | GreenCheck");
  return (
    <Page>
      <section className="page-head wrap">
        <h1>How it works</h1>
        <p className="lead">
          Greenwashing means looking greener than you are. GreenCheck gives every company a number
          for that risk. 0 is best, 100 is worst.
        </p>
      </section>

      <section className="wrap how-first" id="score" aria-labelledby="score-title">
        <h2 className="vh" id="score-title">What the number means</h2>
        <ScoreLimits />
      </section>

      <section className="block wrap" id="parts">
        <h2>What we ask</h2>
        <div className="body">
          <p className="say">Five questions. Each one gets 0 to {PART_MAX} points, and the points are added up.</p>
          <ul className="lines questions" role="list">
            {PARTS.map(({ key, name, question }) => <li key={key}><b>{question}</b> <span>{name}</span></li>)}
          </ul>
        </div>
      </section>

      <section className="block wrap" id="keep-in-mind">
        <h2>Keep in mind</h2>
        <ul className="body lines" role="list">{KEEP_IN_MIND.map(line => <li key={line}>{line}</li>)}</ul>
      </section>

      <section className="more wrap" aria-labelledby="more-title">
        <h2 id="more-title">More details</h2>
        <div className="folds">
          <Fold id="points" title="How the points are given">
            <p className="say">
              Each question gets 0 to {PART_MAX} points. 0 to {PART_LIMITS.low} is low, {PART_LIMITS.low + 1} to{" "}
              {PART_LIMITS.medium} is medium, {PART_LIMITS.medium + 1} to {PART_MAX} is high.
            </p>
            <PartLevels />
          </Fold>
          <Fold id="weight" title="How strong a source is"><SourceWeight /></Fold>
          <Fold id="no-score" title="When there is no number">
            <p className="say">
              There is no number when we can’t read any page of the company, when the text says too
              little about the environment, or when the AI gives no answer. We never show 0 instead.
            </p>
          </Fold>
          <Fold id="left-out" title="What it does not read">
            <ul className="lines" role="list">{LEFT_OUT.map(line => <li key={line}>{line}</li>)}</ul>
          </Fold>
          <Fold id="samples" title="How the five examples were made">
            <p className="say">
              They are not live checks. On {CHECKED_ON} an AI collected the facts and checked them
              against the linked sources. It then gave the points three times, each time without seeing
              the others. Each part shows the middle one.
            </p>
            <p><Link className="tap" to="/reports">See the examples</Link></p>
          </Fold>
          <Fold id="rules" title="Laws and standards"><RelatedRules /></Fold>
          <Fold id="hood" title="For developers">
            <ul className="lines" role="list">
              <li>
                <b>Several language models in a chain</b>, tried one after the other. If every one
                fails, there is no score at all.
              </li>
              <li>
                <b>{FACTS.testCases} test cases</b>: {FACTS.scoringCases} for the scoring,{" "}
                {FACTS.trickCases} of them tricks with hidden instructions, and {FACTS.refusalCases}{" "}
                for text it should turn away.
              </li>
              <li>
                <b>{FACTS.browserTests} browser tests</b> that start all three services together, with
                stand-ins for the AI, the search and the database.
              </li>
              <li>
                The scale, the weights and the vocabulary live <b>outside the engine</b>. A small
                second set, for privacy policies, already runs through the same code in the tests.
              </li>
            </ul>
            <p><a className="tap" href={REPO_URL}>Read the code on GitHub</a></p>
          </Fold>
        </div>
      </section>
    </Page>
  );
}
