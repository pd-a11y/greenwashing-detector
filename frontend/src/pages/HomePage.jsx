// Home: one marked quote, the five sample reports, and how it works.
import { Link, navigate } from "../router.jsx";
import { LIVE_CHECKS, REPO_URL, SETUP_URL } from "../config.js";
import { SAMPLES, sampleByName } from "../lib/samples.js";
import { riskWord, TONES } from "../lib/parts.js";
import { FACTS } from "../lib/facts.js";
import { useTitle } from "../lib/useTitle.js";
import { MarkedQuote } from "../components/MarkedQuote.jsx";
import { Page } from "../components/Shell.jsx";
import { CompanyForm } from "../components/check/CompanyForm.jsx";

const QUOTE = [
  [
    "“Our ", { stroke: 1, text: "ambition", verdict: "too_vague" },
    " is to be a ", { stroke: 2, text: "net zero company", verdict: "walked_back" },
  ],
  ["by 2050 or sooner, and to ", { stroke: 3, text: "help the world", verdict: "too_vague" }, " get to net zero.”"],
];
const QUOTE_SOURCE = "https://www.bp.com/about-us/sustainability/getting-to-net-zero";
const NOTES = [
  { phrase: "ambition", verdict: "too_vague", text: "An ambition is not a commitment." },
  {
    phrase: "net zero company",
    verdict: "walked_back",
    text: "In 2025 BP dropped its aim for the carbon in the oil and gas it produces.",
  },
  { phrase: "help the world", verdict: "too_vague", text: "No number, no date, no way to check it." },
];

const STEPS = [
  "It searches for the company’s sustainability page and reads the opening part of the first likely result.",
  "It turns away text that is not about sustainability.",
  "It collects up to five news articles, as short excerpts.",
  "A language model scores the five parts against a fixed scale.",
];

const FROM_HOME = { from: "/" };

function SampleStrip() {
  return (
    <section className="reports-strip" aria-labelledby="samples-title" id="samples">
      <h2 className="vh" id="samples-title">Sample reports</h2>
      <ul className="strip" role="list">
        {SAMPLES.map(sample => (
          <li key={sample.id}>
            <Link className={TONES[sample.level]} to={sample.path} state={FROM_HOME}>
              <span className="co">{sample.company}</span>
              <span className="num">{sample.score}</span>
              <span className="risk">{riskWord(sample.score)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="wrap strip-note">
        Sample reports, not live checks. The scores were set from the linked sources, using the
        same scale.
      </p>
    </section>
  );
}

/** One field on Home; the rest of the work happens on /check. */
function QuickCheck() {
  function check(company) {
    const sample = sampleByName(company);
    if (sample) navigate(sample.path, { state: FROM_HOME });
    else navigate("/check", { state: { company, start: true } });
  }
  return (
    <div className="body quick-check">
      <CompanyForm onCheck={check} />
      <div className="quick-check-other">
        <Link className="tap" to="/check?with=claim">Paste a claim</Link>
        <Link className="tap" to="/check?with=pdf">Upload a report (PDF)</Link>
      </div>
    </div>
  );
}

export function HomePage() {
  useTitle("GreenCheck: read a company’s green claims next to the evidence");
  return (
    <Page>
      <section className="hero wrap">
        <h1>Read a company’s green claims next to the evidence.</h1>
        <p className="lead">
          GreenCheck reads what a company says about sustainability, checks it against public
          sources, and scores the risk of greenwashing from 0 to 100.
        </p>
        <MarkedQuote lines={QUOTE} notes={NOTES} by={<a href={QUOTE_SOURCE}>BP, on its website</a>} />
        <Link className="btn" to="/reports/bp" state={FROM_HOME}>Open the BP report</Link>
      </section>

      <SampleStrip />

      <section className="block wrap" id="check">
        <h2>Check another company</h2>
        {LIVE_CHECKS ? <QuickCheck /> : (
          <div className="body">
            <p className="say">
              New checks are switched off on this site. The code is public, so you can run them
              yourself with your own API keys.
            </p>
            <p><a className="tap" href={SETUP_URL}>Set it up</a></p>
          </div>
        )}
      </section>

      <section className="block wrap wide" id="how">
        <h2>How a report is made</h2>
        <ol className="steps" role="list">
          {STEPS.map((step, index) => (
            <li key={step}><span className="n" aria-hidden="true">{index + 1}</span><p>{step}</p></li>
          ))}
        </ol>
      </section>

      <section className="block wrap" id="hood">
        <h2>Under the hood</h2>
        <div className="body">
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
        </div>
      </section>
    </Page>
  );
}
