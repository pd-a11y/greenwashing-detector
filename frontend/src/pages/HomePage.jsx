// Home: type a company name, or pick one of the five samples. Below that, one
// sentence with the marks a report would give it, and how it works.
import { Link } from "../router.jsx";
import { explainOnce } from "../lib/words.js";
import { useBarColor } from "../lib/useBarColor.js";
import { useTitle } from "../lib/useTitle.js";
import { MarkedQuote } from "../components/MarkedQuote.jsx";
import { SampleStrip } from "../components/SampleStrip.jsx";
import { Page } from "../components/Shell.jsx";
import { WordNotes } from "../components/WordNotes.jsx";
import { LookUp } from "../components/check/LookUp.jsx";

const QUOTE = [
  [
    "“Our ", { stroke: 1, text: "ambition", verdict: "too_vague" },
    " is to be a ", { stroke: 2, text: "net zero company", verdict: "walked_back" },
  ],
  ["by 2050 or sooner, and to ", { stroke: 3, text: "help the world", verdict: "too_vague" }, " get to net zero.”"],
];
const QUOTE_SOURCE = "https://www.bp.com/about-us/sustainability/getting-to-net-zero";
const NOTES = [
  { phrase: "ambition", verdict: "too_vague", text: "An ambition is not a promise." },
  {
    phrase: "net zero company",
    verdict: "walked_back",
    text: "In 2025 BP dropped a part of this goal.",
  },
  { phrase: "help the world", verdict: "too_vague", text: "No number, no date, no way to check it." },
];
const [NET_ZERO] = explainOnce(["net zero"]);

const STEPS = [
  "You type the name of a company.",
  "GreenCheck reads what the company says, and what the news says about it.",
  "You see how big the risk is, why, and where every fact comes from.",
];

export function HomePage() {
  useTitle("GreenCheck: is this company as green as it says?");
  useBarColor("--green");
  return (
    <Page name="home">
      <div className="first-screen">
        <section className="hero wrap">
          <h1>Is this company as green as it says?</h1>
          <p className="lead">Type a company name. We compare what it says with what others found.</p>
          <LookUp from="/" />
        </section>
        <SampleStrip from="/" />
      </div>

      <section className="example wrap" aria-labelledby="example-title">
        <h2 id="example-title">What we look for</h2>
        <p className="lead">One sentence from BP, a British oil and gas company:</p>
        <MarkedQuote lines={QUOTE} notes={NOTES} by={<a href={QUOTE_SOURCE}>BP, on its website</a>} />
        <WordNotes words={NET_ZERO} />
        <p><Link className="tap" to="/reports/bp" state={{ from: "/" }}>See the BP report</Link></p>
      </section>

      <section className="block wrap wide" id="how">
        <h2>How it works</h2>
        <ol className="steps" role="list">
          {STEPS.map((step, index) => (
            <li key={step}><span className="n" aria-hidden="true">{index + 1}</span><p>{step}</p></li>
          ))}
        </ol>
        <p className="steps-more"><Link className="tap" to="/how-it-works">More about how it works</Link></p>
      </section>
    </Page>
  );
}
