// The laws and standards that ask about the same things as the reports. Someone
// who reviews a company would look at them next. The score uses none of them.
//
//   RULES       every rule once, by its id. A finding of an example names its
//               rules in sampleReports.json, each with `who`: does the company
//               have to follow it, and since when?
//   FAMILIES    where a rule comes from, and who has to follow it
//   PART_RULES  the ids of the rules that belong to each of the five parts
//
// `asks` goes on after "A rule on this", and the name comes last, because few
// people know it. All of it was compared with the official texts on the day in
// RULES_CHECKED. docs/laws-and-standards.md says how each rule was picked.
import { PARTS } from "./parts.js";

export const RULES_CHECKED = "23 December 2026";

const IFRS_S2 = "https://www.ifrs.org/content/dam/ifrs/publications/html-standards-issb/english/2026/issued/issbs2.html";
const ESRS = "https://eur-lex.europa.eu/eli/reg_del/2023/2772/oj/eng";
const EU_CONSUMER_LAW = "https://eur-lex.europa.eu/eli/dir/2005/29/2026-09-27";
const US_GUIDES = "https://www.ecfr.gov/current/title-16/chapter-I/subchapter-B/part-260";

export const FAMILIES = {
  ifrs: {
    name: "IFRS S2",
    says: " is an international standard for what companies tell investors about the climate. Each country decides who has to use it. Companies on the stock market in London use a UK version for the years from 2027 on, or say why not. We know of no rule in the US that makes a company use it.",
    rules: {
      "ifrs-plan": {
        name: "IFRS S2, paragraph 14(a)", href: `${IFRS_S2}#IFRS-S2_14__IFRS-S2_14_a`,
        asks: "asks how a company plans to reach its climate targets",
      },
      "ifrs-earlier": {
        name: "IFRS S2, paragraph 14(c)", href: `${IFRS_S2}#IFRS-S2_14__IFRS-S2_14_c`,
        asks: "asks how the climate plans that a company announced earlier are going",
      },
      "ifrs-target": {
        name: "IFRS S2, paragraph 33", href: `${IFRS_S2}#IFRS-S2_33`,
        asks: "lists what a company has to say about each climate target, such as when it ends and the steps on the way",
      },
      "ifrs-checked": {
        name: "IFRS S2, paragraph 34(a)", href: `${IFRS_S2}#IFRS-S2_34__IFRS-S2_34_a`,
        asks: "asks whether someone outside the company has checked the climate target",
      },
      "ifrs-change": {
        name: "IFRS S2, paragraph 34(d)", href: `${IFRS_S2}#IFRS-S2_34__IFRS-S2_34_d`,
        asks: "asks a company to explain every change to a climate target",
      },
      "ifrs-progress": {
        name: "IFRS S2, paragraph 35", href: `${IFRS_S2}#IFRS-S2_35`,
        asks: "asks how far a company has come with each climate target, and how its results changed",
      },
      "ifrs-credits": {
        name: "IFRS S2, paragraph 36(e)", href: `${IFRS_S2}#IFRS-S2_36__IFRS-S2_36_e`,
        asks: "asks how much a climate target relies on paying for cuts elsewhere",
      },
    },
  },
  gri: {
    name: "GRI 102",
    says: " is an international standard for climate reports. Companies can choose to use it. It counts for reports from 2027 on.",
    rules: {
      "gri-targets": {
        name: "GRI 102-4", href: "https://www.globalreporting.org/publications/documents/english/gri-102-climate-change-2025/#disclosure-102-4",
        asks: "asks how climate targets fit the limit of 1.5°C, and how far the company has come with them",
      },
    },
  },
  esrs: {
    name: "ESRS",
    says: " is the EU’s own standard for the sustainability reports of large companies. H&M has to use it, and Shell chose to. A new version starts in 2027. The paragraph numbers here are those for 2025.",
    rules: {
      "esrs-actions": {
        name: "ESRS 2, paragraph 68(e)", href: `${ESRS}#d1e7726-3-1`,
        asks: "asks how the actions that a company announced earlier are going",
      },
      "esrs-progress": {
        name: "ESRS 2, paragraph 80(j)", href: `${ESRS}#d1e8009-3-1`,
        asks: "asks how far a company has come with its targets, and whether that is as fast as planned",
      },
      "esrs-limit": {
        name: "ESRS E1-4, paragraph 34(e)", href: `${ESRS}#d1e11246-3-1`,
        asks: "asks whether climate targets fit the limit of 1.5°C, and whether someone outside has checked them",
      },
    },
  },
  eu: {
    name: "EU Directive 2005/29/EC",
    says: " is about what companies tell consumers in the EU. Each EU country puts it into its own law. Its rules on green words, labels and promises count only since 27 September 2026.",
    rules: {
      "eu-facts": {
        name: "EU Directive 2005/29/EC, Article 6(1)(b)", href: `${EU_CONSUMER_LAW}#art_6`,
        asks: "asks for true facts about a product, such as how it was made",
      },
      "eu-promise": {
        name: "EU Directive 2005/29/EC, Article 6(2)(d)", href: `${EU_CONSUMER_LAW}#art_6`,
        asks: "asks for a detailed public plan with dates behind a green promise, and for regular checks by an outside expert",
      },
      "eu-left-out": {
        name: "EU Directive 2005/29/EC, Article 7", href: `${EU_CONSUMER_LAW}#art_7`,
        asks: "asks for all important facts, in clear words",
      },
      "eu-proof": {
        name: "EU Directive 2005/29/EC, Article 12", href: `${EU_CONSUMER_LAW}#art_12`,
        asks: "lets a court or an authority ask a company for proof of its claim",
      },
      "eu-label": {
        name: "EU Directive 2005/29/EC, Annex I, point 2a", href: `${EU_CONSUMER_LAW}#anx_I`,
        asks: "bans green labels that nobody independent stands behind",
      },
      "eu-words": {
        name: "EU Directive 2005/29/EC, Annex I, point 4a", href: `${EU_CONSUMER_LAW}#anx_I`,
        asks: "bans broad green words such as “eco-friendly” without an explanation or official proof",
      },
      "eu-neutral": {
        name: "EU Directive 2005/29/EC, Annex I, point 4c", href: `${EU_CONSUMER_LAW}#anx_I`,
        asks: "bans calling a product climate neutral because a company pays for cuts elsewhere",
      },
    },
  },
  ads: {
    name: "The UK advertising codes",
    says: " are for adverts in the UK. They are rules, but not laws. The regulator ASA decides whether an advert breaks them. Rule 9.2 is for TV and radio. For other adverts, rule 11.1 has the same words.",
    rules: {
      "uk-tv": {
        name: "UK code for TV adverts, rule 9.2", href: "https://www.asa.org.uk/type/broadcast/code_section/09.html",
        asks: "says that the basis of a green claim must be clear, and that leaving out important facts can mislead",
      },
    },
  },
  act: {
    name: "The UK Companies Act",
    says: " is law. This section is for large UK companies, such as Shell and BP.",
    rules: {
      "uk-act": {
        name: "UK Companies Act, section 414CB(2A)(g)", href: "https://www.legislation.gov.uk/ukpga/2006/46/section/414CB#section-414CB-2A-g",
        asks: "asks a company to describe its climate targets and how far it has come with them",
      },
    },
  },
  california: {
    name: "California’s Health and Safety Code",
    says: " is law in that state. This section is for companies that do business there and talk of net zero there. It is not clear whether it covers goals for the future.",
    rules: {
      "ca-net-zero": {
        name: "California’s Health and Safety Code, section 44475.2", href: "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=HSC&sectionNum=44475.2.",
        asks: "asks a company that talks of net zero to publish what that rests on and how it measures its progress",
      },
    },
  },
  us: {
    name: "The US Green Guides",
    says: " show how the US consumer authority FTC looks at green claims. They are guidance, not a law.",
    rules: {
      "us-compare": {
        name: "US Green Guides, section 260.3(d)", href: `${US_GUIDES}/section-260.3#p-260.3(d)`,
        asks: "says that a comparison should be clear and have proof behind it",
      },
      "us-words": {
        name: "US Green Guides, section 260.4", href: `${US_GUIDES}/section-260.4`,
        asks: "advises against broad claims such as “eco-friendly” without an explanation",
      },
    },
  },
};

export const RULES = Object.fromEntries(Object.values(FAMILIES).flatMap(family =>
  Object.entries(family.rules).map(([id, rule]) => [id, { id, family, ...rule }])));

export const PART_RULES = {
  specificity: ["ifrs-target", "eu-promise"],
  data_consistency: ["ifrs-progress", "eu-facts"],
  third_party_certification: ["ifrs-checked", "eu-label"],
  negative_news: [],
  greenwashing_language: ["eu-words", "us-words"],
};

/** The rules of the five parts, as rows for a list. */
export const partRows = PARTS.map(({ key, name }) => ({
  head: name,
  rules: PART_RULES[key].map(id => RULES[id]),
  none: PART_RULES[key].length ? null : "No rule. This part rests on what the press, the courts and the authorities say.",
}));

/** The rules of an example's findings, one row for each finding, with a way back to it. */
export const findingRows = findings => findings.map(({ n, rules }) => ({
  head: `Finding ${n}`,
  href: `#finding-${n}`,
  rules,
  none: rules.length ? null : "No rule that we know clearly fits.",
}));
