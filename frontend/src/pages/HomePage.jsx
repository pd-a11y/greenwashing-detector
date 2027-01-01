// Home: type a company name, or pick one of the five samples. Below that, one
// sentence with the marks a report would give it, and how it works.
import { flushSync } from "react-dom";
import { Link, navigate, useLocation } from "../router.jsx";
import { LIVE_CHECKS } from "../config.js";
import { loadLocalHistory, onLocalHistoryChange } from "../localHistory.js";
import { riskWord, TONES } from "../lib/parts.js";
import { savedRows } from "../lib/reportRows.js";
import { sampleBySlug } from "../lib/samples.js";
import { useStored } from "../lib/stored.js";
import { explainOnce } from "../lib/words.js";
import { useBarColor } from "../lib/useBarColor.js";
import { useTitle } from "../lib/useTitle.js";
import { MarkedQuote } from "../components/MarkedQuote.jsx";
import { SampleStrip } from "../components/SampleStrip.jsx";
import { Page } from "../components/Shell.jsx";
import { WordNotes } from "../components/WordNotes.jsx";
import { ClaimForm } from "../components/check/ClaimForm.jsx";
import { LookUp } from "../components/check/LookUp.jsx";
import { PdfForm } from "../components/check/PdfForm.jsx";
import { beginCheck, wayAddress, wayOf } from "../components/check/ways.js";
import { Ways } from "../components/check/Ways.jsx";

const TO_TRY = ["shell", "hm", "patagonia", "tesla", "bp"].map(sampleBySlug);
const SAVED_SHOWN = 3;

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
  "We read what the company says, and what the news says about it.",
  "You see how big the risk is, why, and where every fact comes from.",
];

function check(company, input) {
  beginCheck(company, input);
  navigate("/check");
}

function pasteInstead() {
  flushSync(() => navigate(wayAddress("/", "claim"), { replace: true }));
  document.getElementById("claim").focus();
}

/** The white field under the title, or the form for a text or a PDF. */
function Search() {
  const { search } = useLocation();
  const way = wayOf(LIVE_CHECKS ? search : "");
  return (
    <div className="search">
      {LIVE_CHECKS && <Ways page="/" way={way} />}
      {way.type === "company" && <LookUp from="/" />}
      {way.type === "claim" && <div className="sheet"><ClaimForm onCheck={check} /></div>}
      {way.type === "pdf" && <div className="sheet"><PdfForm onCheck={check} onPaste={pasteInstead} /></div>}
    </div>
  );
}

/** The newest reports that this browser keeps. */
function Saved() {
  const history = useStored(loadLocalHistory, onLocalHistoryChange);
  const rows = savedRows(history).slice(0, SAVED_SHOWN);
  if (rows.length === 0) return null;
  return (
    <section className="saved" aria-labelledby="saved-title">
      <h2 className="label" id="saved-title">Saved in this browser</h2>
      <ul role="list">
        {rows.map(({ id, path, company, score, level, when }) => (
          <li key={id}>
            <Link className={TONES[level]} to={path} state={{ from: "/" }}>
              <span className="saved-name">{company}</span>{" "}
              {score !== null && <><b>{score}</b>{" "}</>}
              <span className="saved-risk">{riskWord(score)}</span>{" "}
              <span className="saved-when">{when}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FirstScreen() {
  return (
    <div className="first-screen">
      <div className="first-in">
        <p className="label">ESG fact-checking engine</p>
        <h1>Greenwashing{" "}<br />Detector</h1>
        <p className="lead">Is a company as green as it says? Type its name.</p>
        <Search />
        <div className="try">
          <p className="label" id="try">Try:</p>
          <ul role="list" aria-labelledby="try">
            {TO_TRY.map(({ id, company, path }) => (
              <li key={id}><Link to={path} state={{ from: "/" }}>{company}</Link></li>
            ))}
          </ul>
        </div>
        <p className="first-more"><Link to="/how-it-works">How it works</Link></p>
        {LIVE_CHECKS && <Saved />}
      </div>
    </div>
  );
}

export function HomePage() {
  useTitle("Greenwashing Detector: is this company as green as it says?");
  useBarColor("--deep");
  return (
    <Page name="home">
      <FirstScreen />
      <SampleStrip from="/" />

      <section className="block example wrap" aria-labelledby="example-title">
        <h2 id="example-title">What we look for</h2>
        <p className="lead">One sentence from BP, a British oil and gas company:</p>
        <MarkedQuote lines={QUOTE} notes={NOTES} by={<a href={QUOTE_SOURCE}>BP, on its website</a>} />
        <WordNotes words={NET_ZERO} />
        <p><Link className="tap" to="/reports/bp" state={{ from: "/" }}>See the BP report</Link></p>
      </section>

      <section className="block wrap" id="how">
        <h2>How it works</h2>
        <ol className="steps" role="list">
          {STEPS.map((step, index) => (
            <li key={step}><span className="n" aria-hidden="true">{`0${index + 1}`}</span><p>{step}</p></li>
          ))}
        </ol>
        <p className="steps-more"><Link className="tap" to="/how-it-works">More about how it works</Link></p>
      </section>
    </Page>
  );
}
