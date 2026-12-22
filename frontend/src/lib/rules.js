// The rules a reviewer would look at next, for each of the five parts. The
// score applies none of them.
//
// Every sentence was checked against the linked text on 22 December 2026. The
// name is the start of the sentence and carries the link. The IFRS address is
// the page of the standard, because paragraphs have no address of their own.

const EU_DIRECTIVE = {
  name: "EU Directive 2024/825",
  href: "https://eur-lex.europa.eu/eli/dir/2024/825/oj",
};
const IFRS_S2 = "https://www.ifrs.org/issued-standards/ifrs-sustainability-standards-navigator/ifrs-s2-climate-related-disclosures/#standard";

/** Part key → its rules, in the order they are shown. */
export const RULES = {
  specificity: [
    {
      ...EU_DIRECTIVE,
      text: " has applied since 27 September 2026, through each country’s own law. It bans generic green claims unless the company can show recognised excellent environmental performance, such as the EU Ecolabel.",
    },
    {
      name: "IFRS S2, paragraph 33",
      href: IFRS_S2,
      text: ", lists what a company must disclose about each climate target.",
    },
  ],
  data_consistency: [
    {
      name: "GRI 102: Climate Change 2025",
      href: "https://www.globalreporting.org/publications/documents/english/gri-102-climate-change-2025/",
      text: " sets out which emissions figures a company reports. It applies to material published from 1 January 2027.",
    },
  ],
  third_party_certification: [
    {
      name: "IFRS S2, paragraph 34",
      href: IFRS_S2,
      text: ", asks whether an outside party has validated the target.",
    },
    {
      ...EU_DIRECTIVE,
      text: " bans sustainability labels that are not based on a certification scheme or set up by a public authority.",
    },
  ],
  negative_news: [
    { text: "No rule applies. This part rests on press and official reports." },
  ],
  greenwashing_language: [
    {
      name: "The US FTC Green Guides",
      href: "https://www.ecfr.gov/current/title-16/chapter-I/subchapter-B/part-260/section-260.4",
      text: " advise against unqualified broad claims such as “eco-friendly”. They are guidance, not law.",
    },
  ],
};
