// The findings: what the company says next to what we found. Each one starts
// with a short sentence. The whole text and its sources open on demand.
import { useId } from "react";
import { useOpen } from "../../router.jsx";
import { opening } from "../../lib/limits.js";
import { inWords } from "../../lib/lists.js";
import { TONES } from "../../lib/parts.js";
import { VERDICTS } from "../../lib/verdicts.js";
import { Rule } from "../Rules.jsx";
import { WordNotes } from "../WordNotes.jsx";
import { SourceLinks } from "./SourceLinks.jsx";

/** The words of a claim or record, with the phrase that matters marked. */
export function Words({ text, mark, isQuote, tone }) {
  const at = mark ? text.indexOf(mark) : -1;
  return (
    <>
      {isQuote && "“"}
      {at < 0 ? text : (
        <>
          {text.slice(0, at)}
          <mark className={`stroke ${tone}`}>{mark}</mark>
          {text.slice(at + mark.length)}
        </>
      )}
      {isQuote && "”"}
    </>
  );
}

/** What a finding says at first sight: the words that may need explaining. */
export const firstSight = finding =>
  (finding.type === "pair" ? `${finding.claim.text} ${finding.record.short}` : finding.text);

/** The laws and standards that ask about the same thing. Never a verdict on the company. */
function RuleNotes({ rules }) {
  return (
    <div className="rule-notes">
      {rules.map((rule, index) => (
        <p key={rule.id}>
          <Rule rule={rule} start={index === 0 ? "A rule on this" : "Another rule"} />
          {rule.who !== rules[index + 1]?.who && ` ${rule.who}`}
        </p>
      ))}
      <p>We only name rules. We don’t judge whether they were broken. This is not legal advice.</p>
    </div>
  );
}

const counted = (number, thing) => `${number} ${thing}${number === 1 ? "" : "s"}`;

/** Opens the rest of a finding: the whole text, its sources, and the rules. */
function More({ finding, report, numbers, pages = [], rules = [], children }) {
  const [open, toggle] = useOpen(`details-${report.id}-${finding.n}`);
  const id = useId();
  const sources = numbers.length + pages.length;
  if (sources === 0 && !children) return null;
  const what = inWords([
    children && "Details",
    sources > 0 && counted(sources, "source"),
    rules.length > 0 && counted(rules.length, "rule"),
  ].filter(Boolean));
  return (
    <>
      <button className="quiet-btn tap more-btn" type="button" aria-expanded={open} aria-controls={id} onClick={toggle}>
        {open ? `Hide ${what.toLowerCase()}` : what}<span className="vh"> of finding {finding.n}</span>
      </button>
      <div className="more-body" id={id} hidden={!open}>
        {children}
        <SourceLinks report={report} numbers={numbers} pages={pages} finding={finding.n} />
        {rules.length > 0 && <RuleNotes rules={rules} />}
      </div>
    </>
  );
}

function Strip({ as: Heading, tone, word, n, of }) {
  return (
    <Heading className={`call ${tone}`}>
      <span>{word}</span>
      <span className="no"><span className="vh">Finding </span>{n} of {of}</span>
    </Heading>
  );
}

/** A finding that pairs a claim with the record. */
function PairFinding({ finding, report, words, explain, as }) {
  const { claim, record } = finding;
  const { word, tone } = VERDICTS[finding.verdict];
  const numbers = [...new Set([...claim.sources, ...record.sources])].sort((a, b) => a - b);
  return (
    <>
      <Strip as={as} tone={tone} word={word} n={finding.n} of={report.findings.length} />
      <div className="cols">
        <div className="side claim">
          <p className="when">{claim.when}</p>
          <p className="words"><Words {...claim} tone={tone} /></p>
          <WordNotes words={words} />
        </div>
        <div className="side record">
          <p className="when">{record.when}</p>
          <p className="words">{record.short}</p>
          <More finding={finding} report={report} numbers={numbers} rules={finding.rules}>
            <p>{record.text}</p>
            <WordNotes words={explain(record.text)} />
          </More>
        </div>
      </div>
    </>
  );
}

/** A finding from a live check: the model's own sentence, and where it can be checked. */
function NoteFinding({ finding, report, words, as }) {
  const word = finding.level ? `${finding.title}, ${finding.level}` : finding.title;
  return (
    <>
      <Strip as={as} tone={finding.level ? TONES[finding.level] : "bare"} word={word} n={finding.n} of={report.findings.length} />
      <div className="cols one">
        <div className="side">
          <p className="words">{finding.text}</p>
          <WordNotes words={words} />
          {finding.named.length > 0 && (
            <p className="named-source">The AI names this source: {finding.named.join("; ")}</p>
          )}
          <More finding={finding} report={report} numbers={finding.sources} pages={finding.pages} />
        </div>
      </div>
    </>
  );
}

/**
 * @param words   the hard words that come up here first, see explainOnce()
 * @param explain gives the hard words of the text behind "Details", see newWords()
 * @param as      the heading element of the coloured strip
 */
export function Finding({ words = [], explain = () => [], as = "h3", ...rest }) {
  const Kind = rest.finding.type === "pair" ? PairFinding : NoteFinding;
  return <Kind {...rest} words={words} explain={explain} as={as} />;
}

/** Quotation marks around a text, unless it brings its own. */
export const quoted = text => (/["“”„«»]/.test(text) ? text : `“${text}”`);

const FOLDED = 600;

/** What someone pasted. A long text is folded, so the findings stay near the top. */
function Pasted({ text }) {
  const [open, toggle] = useOpen("pasted");
  const isLong = text.length > FOLDED;
  return (
    <div className={isLong ? "pasted long" : "pasted"}>
      <p className="when">You pasted this</p>
      <blockquote className="words">{quoted(open ? text : opening(text, FOLDED))}</blockquote>
      {isLong && (
        <button className="quiet-btn tap" type="button" aria-expanded={open} onClick={toggle}>
          {open ? "Show less" : "Show all of it"}
        </button>
      )}
    </div>
  );
}

/** @param words for each finding, the hard words that come up there first */
export function Findings({ report, words, explain }) {
  const paired = report.kind === "sample";
  if (report.findings.length === 0 && !report.pasted) {
    return (
      <section className="findings wrap" id="findings">
        <h2>What we found</h2>
        <p className="say findings-none">
          We found nothing to question in what we read. That doesn’t prove the claims are true.
        </p>
        {report.sources.length > 0 && <p><a className="tap" href="#sources">See the sources</a></p>}
      </section>
    );
  }
  return (
    <section className="findings wrap" id="findings">
      <h2>{paired ? `What ${report.company} says, and what we found` : "What we found"}</h2>
      {report.pasted && <Pasted text={report.pasted} />}
      {report.findings.length > 0 ? (
        <ol className="pairs" role="list">
          {report.findings.map((finding, index) => (
            <li className="pair" id={`finding-${finding.n}`} key={finding.n}>
              <Finding finding={finding} report={report} words={words[index]} explain={explain} />
            </li>
          ))}
        </ol>
      ) : (
        <p className="say findings-none">
          We found nothing to question in this text. That doesn’t prove the claim is true.
        </p>
      )}
    </section>
  );
}
