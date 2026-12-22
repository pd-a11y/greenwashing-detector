// The laws and standards next to a finding and on "How it works". A site that
// judges other people's claims must not overstate its own legal authority.
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { inWords, upperFirst } from "../lib/lists.js";
import { FAMILIES, findingRows, partRows, PART_RULES, RULES } from "../lib/rules.js";
import { PARTS } from "../lib/parts.js";
import { liveReport } from "../lib/report.js";
import { SAMPLES } from "../lib/samples.js";
import { ReportRules } from "../components/report/ReportRules.jsx";

const all = Object.values(RULES);
const OFFICIAL = new RegExp(`^https://(${[
  "eur-lex.europa.eu", "www.ifrs.org", "www.globalreporting.org", "www.legislation.gov.uk",
  "www.asa.org.uk", "www.ecfr.gov", "leginfo.legislature.ca.gov",
].map(host => host.replaceAll(".", "\\.")).join("|")})/`);
const sentences = text => text.split(/(?<=\.) (?=[A-Z])/);
const matched = SAMPLES.flatMap(report => report.findings.flatMap(finding => finding.rules));
const said = all.map(({ asks }) => `A rule on this ${asks}.`)
  .concat(matched.map(({ who }) => who), Object.values(FAMILIES).map(({ name, says }) => name + says));

describe("the rules", () => {
  it("lead to the official text, each to its own", () => {
    all.forEach(rule => expect(rule.href, rule.name).toMatch(OFFICIAL));
    expect(new Set(all.map(rule => rule.name)).size).toBe(all.length);
  });

  it("are short, whole sentences", () => {
    said.flatMap(sentences).forEach(sentence => {
      expect(sentence).toMatch(/^[A-Z].*\.$/);
      expect(sentence.split(" ").length, sentence).toBeLessThan(30);
    });
  });

  it("never say that a company broke one, and name no directive that never became law", () => {
    said.forEach(text => expect(text).not.toMatch(/violat|breach|illegal|unlawful|non-complian|guilty|Green Claims Directive/i));
  });

  it("have an answer for each of the five parts, also when there is no rule", () => {
    expect(Object.keys(PART_RULES)).toEqual(PARTS.map(part => part.key));
    partRows.forEach(({ rules, none }) => {
      rules.forEach(rule => expect(rule?.href).toBeTruthy());
      expect(Boolean(none)).toBe(rules.length === 0);
    });
  });
});

describe.each(SAMPLES.map(report => [report.company, report]))("the rules for %s", (company, report) => {
  it("are known, at most two for a finding, and most findings have one", () => {
    report.findings.forEach(({ rules }) => {
      expect(rules.length).toBeLessThanOrEqual(2);
      rules.forEach(({ id, who, ...rule }) => {
        expect(RULES[id]).toMatchObject(rule);
        expect(who).toBeTruthy();
      });
    });
    expect(report.findings.filter(({ rules }) => rules.length > 0).length).toBeGreaterThanOrEqual(3);
  });

  it("are listed finding by finding, with who has to follow them, and never as a verdict", () => {
    const page = renderToStaticMarkup(<ReportRules report={report} />);
    expect(page).toContain("This is not legal advice.");
    expect(page).toContain(`We did not check whether ${company.replace("&", "&amp;")} broke any of them, and the score does not use them.`);
    findingRows(report.findings).forEach(({ head, href, rules, none }) => {
      expect(page).toContain(`<a href="${href}">${head}</a>`);
      rules.forEach(rule => expect(page).toContain(rule.family.says.replaceAll("&", "&amp;")));
      if (none) expect(page).toContain(none);
    });
  });
});

it("docs/laws-and-standards.md says the same as the reports", () => {
  const page = readFileSync(fileURLToPath(new URL("../../../docs/laws-and-standards.md", import.meta.url)), "utf8").replaceAll("\r\n", "\n");
  const after = words => page.slice(page.indexOf(words) + words.length).split("\n\n");
  const reports = [...SAMPLES].sort((a, b) => a.company.localeCompare(b.company));
  const findingsWith = rule => reports
    .map(({ company, findings }) => [company, findings.filter(({ rules }) => rules.some(({ id }) => id === rule.id)).map(({ n }) => n)])
    .filter(([, numbers]) => numbers.length > 0)
    .map(([company, numbers]) => `${company} ${inWords(numbers)}`).join(", ");
  expect(after("| Rule | What it asks for | Findings |\n|---|---|---|\n")[0].split("\n")).toEqual(all.filter(findingsWith)
    .map(rule => `| [${rule.name}](${rule.href}) | ${upperFirst(rule.asks)} | ${findingsWith(rule)} |`));
  expect([...after("findings have none:")[1].matchAll(/^- \*\*(.+?)\*\*/gm)].map(([, finding]) => finding)).toEqual(
    reports.flatMap(({ company, findings }) => findings.filter(({ rules }) => rules.length === 0).map(({ n }) => `${company} ${n}`)));
});

it("a live report gets the rules of the five questions, because nobody matched its findings to one", () => {
  const report = liveReport({ id: "1", company_name: "Example Energy", flags: [{ type: "Vague Claims", description: "No date." }] });
  const page = renderToStaticMarkup(<ReportRules report={report} />);
  expect(page).toContain("the same things as our five questions");
  PARTS.forEach(part => expect(page).toContain(`<h4>${part.name}</h4>`));
  expect(page).not.toContain("#finding-");
});
