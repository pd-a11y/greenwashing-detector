// One shape for every report the site can show.
//
//   sampleReport(slug, stored)  a bundled sample: findings pair a claim with the record
//   liveReport(payload, input)  what the server returned for a check someone ran
//
// The pages only read this shape. The rule for both: show what is stored, and
// nothing where nothing is stored. No default score, no guessed link between a
// finding and a source, no claim about a check nobody made.
import { formatDate, formatDateTime, formatDay } from "./dates.js";
import { PAGE_LIMIT, TEXT_LIMIT, thousands } from "./limits.js";
import { upperFirst } from "./lists.js";
import { modelName } from "./models.js";
import { PARTS, partLevel, scoreLevel } from "./parts.js";
import { RULES } from "./rules.js";
import { explainWeight } from "./weights.js";
import { bySite, toHref } from "../utils.js";

export const RUBRIC_VERSION = "3.3";

const isNumber = value => typeof value === "number" && Number.isFinite(value);
const list = value => (Array.isArray(value) ? value : []);
const text = value => (typeof value === "string" ? value.trim() : "");

/** A part's score, or null. Never 0 for "missing". */
const partScore = value => (isNumber(value) && value >= 0 && value <= 20 ? value : null);

/* ---------- sources ---------- */

const SPEAKERS = {
  press: "The press",
  regulator: "A regulator",
  watchdog: "An advertising watchdog",
  court: "A court",
  campaign_group: "A campaign group",
  consumer_group: "A consumer organisation",
  research: "A research institute",
  certifier: "A body that checks climate targets",
  website: "An independent website",
};

function speakerOf(item, company) {
  if (item.speaker === "company") {
    return item.kind === "Filing" ? `${company}, in a regulatory filing` : company;
  }
  return SPEAKERS[item.speaker] || null;
}

function sampleSource(item, index, company) {
  const date = item.date_label || formatDate(item.date);
  return {
    n: index + 1,
    id: item.id,
    title: item.title,
    publisher: item.org,
    origin: [item.org, date].filter(Boolean).join(", "),
    short: [item.short || item.org, date].filter(Boolean).join(", "),
    date: date ? upperFirst(date) : null,
    who: speakerOf(item, company),
    says: item.says,
    isExcerpt: false,
    href: toHref(item.url),
    uses: list(item.stance).map(use => ({
      finding: use.finding ?? null,
      part: use.part ?? null,
      stance: use.stance ?? null,
    })),
    weight: explainWeight(item),
  };
}

function liveSource(raw, index) {
  // Very old jobs stored a bare address instead of an object.
  const item = typeof raw === "string" ? { title: raw, url: raw } : raw || {};
  const publisher = text(item.org);
  const date = formatDate(item.date);
  return {
    n: index + 1,
    id: item.id || null,
    title: text(item.title) || publisher || toHref(item.url) || "Untitled source",
    publisher: publisher || null,
    origin: [publisher, date].filter(Boolean).join(", "),
    short: [publisher || text(item.title) || "Source", date].filter(Boolean).join(", "),
    date,
    who: publisher || null,
    says: text(item.quote) || null,
    isExcerpt: true,
    href: toHref(item.url),
    uses: [],
    weight: explainWeight(item),
  };
}

/* ---------- findings ---------- */

const numbersOf = (ids, sources) => list(ids)
  .map(id => sources.find(source => source.id === id)?.n)
  .filter(Boolean);

/** The words of a sample's claim or record, with the phrase to mark. */
function side(stored, sources) {
  return {
    text: stored.text,
    mark: stored.mark || null,
    isQuote: Boolean(stored.is_quote),
    sources: numbersOf(stored.evidence_ids, sources),
  };
}

function sampleFinding(stored, index, company, sources) {
  const verb = stored.claim.current ? "says" : "said";
  return {
    n: index + 1,
    type: "pair",
    verdict: stored.verdict,
    rules: list(stored.rules).map(({ id, who }) => ({ ...RULES[id], who })),
    claim: {
      ...side(stored.claim, sources),
      when: [`${company} ${verb}`, stored.claim.period].filter(Boolean).join(", "),
    },
    record: {
      ...side(stored.record, sources),
      short: stored.record.short,
      when: ["What we found", stored.record.period].filter(Boolean).join(", "),
    },
  };
}

const SEVERITIES = ["low", "medium", "high"];

/** What a model writes when it has no source to name. */
const NO_SOURCE = /^(none|null|n\/?a|not applicable|unknown)\.?$/i;

/** What the server and the prompt call all that was read of the company. */
const ALL_OF_IT = /^company content\b/i;

/** Every page that was read, with the numbers that ReadFrom gives them. */
const eachPage = sites => sites.flatMap(({ name, links }) => links.map((href, index) =>
  ({ href, name: links.length > 1 ? `${name}, page\u00a0${index + 1}` : name })));

/**
 * The sources a live finding names. The server sends them as one text, so a
 * source is linked only when its id, its address or its exact name is in
 * there. A page is linked only when it was read, and the link may lead to some
 * words on it. Everything else stays plain text.
 */
export function matchNamedSources(named, sources, read = []) {
  const numbers = [];
  const pages = [];
  const rest = [];
  // An address can have a ";" of its own
  const pieces = text(named).split(/[;|](?=\s|$|E-\d)|,(?=\s*E-\d)/).map(piece => piece.trim())
    .filter(piece => piece && !NO_SOURCE.test(piece))
    .flatMap(piece => (ALL_OF_IT.test(piece) ? read.map(({ href }) => href) : piece));
  new Set(pieces).forEach(piece => {
    const page = read.find(({ href }) => href === piece.split("#:~:")[0]);
    if (page) {
      pages.push({ ...page, href: piece });
      return;
    }
    const wanted = piece.toLowerCase();
    const hits = sources.filter(source =>
      [source.id, source.href, source.title, source.publisher]
        .some(name => name && String(name).trim().toLowerCase() === wanted));
    if (hits.length === 1) {
      if (!numbers.includes(hits[0].n)) numbers.push(hits[0].n);
    } else {
      rest.push(piece);
    }
  });
  return { numbers, pages, rest };
}

function liveFinding(flag, index, sources, read) {
  const part = PARTS.find(item => item.flag === flag.type) || null;
  const { numbers, pages, rest } = matchNamedSources(flag.source, sources, read);
  return {
    n: index + 1,
    type: "note",
    part: part?.key || null,
    title: part?.name || text(flag.type) || "Finding",
    level: SEVERITIES.includes(flag.severity) ? flag.severity : null,
    text: text(flag.description),
    sources: numbers,
    pages,
    named: rest,
  };
}

/* ---------- the two kinds of report ---------- */

export function sampleReport(slug, stored) {
  const company = stored.company_name;
  const sources = list(stored.evidence).map((item, index) => sampleSource(item, index, company));
  const checked = formatDate(stored.facts_checked_at);
  return {
    kind: "sample",
    id: slug,
    path: `/reports/${slug}`,
    company,
    score: stored.score,
    addsUp: true,
    level: scoreLevel(stored.score),
    verdict: stored.verdict,
    provisional: false,
    label: `Example, not a live check. An AI collected the facts and set the score from the linked sources on ${checked}.`,
    date: checked,
    parts: PARTS.map(part => ({
      ...part,
      score: stored.parts[part.key].score,
      level: partLevel(stored.parts[part.key].score),
      reason: stored.parts[part.key].reason,
      sources: sources
        .filter(source => source.uses.some(use => use.part === part.key))
        .map(source => source.n),
    })),
    findings: list(stored.findings).map((item, index) => sampleFinding(item, index, company, sources)),
    sources,
    notChecked: list(stored.not_checked),
    pages: [],
    pasted: null,
    rubricVersion: stored.rubric_version || RUBRIC_VERSION,
    model: null,
  };
}

/**
 * What the model read: "page", "claim", "pdf", or "text" when the server only
 * noted that it was given a text. Null when nothing says so. "previews" is for
 * the reports of earlier checks, which people still have in their browser.
 */
function materialOf({ events }, input, snippetsOnly) {
  if (snippetsOnly) return "previews";
  if (input?.type === "claim" || input?.type === "pdf") return input.type;
  const happened = list(events).map(event => event?.name);
  if (happened.includes("manual_content")) return "text";
  return input?.type === "company" || happened.includes("page_found") ? "page" : null;
}

const NAMES = { claim: "the text you gave us", pdf: "the PDF’s text", text: "the text that someone gave the tool" };

/**
 * The same as a sentence that also says what was left out. `shortenedTo` is
 * how many characters the model got when its plan did not take them all.
 */
function readingOf(material, input, shortenedTo) {
  if (isNumber(shortenedTo) && NAMES[material]) {
    return `Only the first ${thousands(shortenedTo)} characters of ${NAMES[material]} were read.`;
  }
  switch (material) {
    case "page": {
      const read = isNumber(shortenedTo) ? shortenedTo : PAGE_LIMIT;
      return `Only the first ${thousands(read)} characters of the company’s own pages were read, and none of its PDF reports.`;
    }
    case "previews": return "No page of the company could be read. Only search previews were read.";
    case "claim":
    case "pdf":
      if (input.pagesRead < input.pages) {
        return `Only about ${input.pagesRead} of the PDF’s ${thousands(input.pages)} pages were read.`;
      }
      return input.length > TEXT_LIMIT
        ? `Only the first ${thousands(TEXT_LIMIT)} characters of the text you gave us were read.`
        : "Only the text you gave us was read, not the company’s own pages.";
    case "text": return "Only a text that someone gave the tool was read, not the company’s own pages.";
    default: return "Only the start of the company’s own pages, or of a text that someone gave the tool, was read.";
  }
}

/**
 * The scores of the parts, as they were stored. The site used to write 0 for a
 * part without a score. Such a 0 only counts when everything adds up.
 */
function storedParts({ dimension_scores: stored, dimensionScores: old, score }) {
  if (stored || !old) return stored || {};
  const sum = PARTS.reduce((total, part) => total + (partScore(old[part.key]) ?? 0), 0);
  return sum === score ? old : Object.fromEntries(Object.entries(old).filter(([, value]) => value !== 0));
}

/**
 * @param payload what GET /api/report/{id} or POST /api/analyze returned
 * @param input   what the person gave us, kept with reports saved in this browser:
 *                { type: "company" | "claim" | "pdf", text, length, pages, pagesRead }
 */
export function liveReport(payload, input = null) {
  if (!payload || payload.error) return null;
  const company = text(payload.company_name) || text(payload.headline) || "Unknown company";
  const id = String(payload.id || payload.job_id || "");
  const stored = storedParts(payload);
  const parts = PARTS.map(part => {
    const score = partScore(stored[part.key]);
    return { ...part, score, level: partLevel(score), reason: null, sources: [] };
  });

  // The score is the sum of its parts. When all five are there, add them up
  // instead of trusting a total that may not match.
  const complete = parts.every(part => part.score !== null);
  const total = isNumber(payload.score) ? payload.score : null;
  const score = complete ? parts.reduce((sum, part) => sum + part.score, 0) : total;

  const sources = list(payload.evidence).map(liveSource);
  const ranAt = payload.completed_at || payload.analyzedAt || null;
  const when = formatDateTime(ranAt);
  const snippetsOnly = (payload.fail_reason || payload.failReason) === "scraping_snippet_fallback";
  const material = materialOf(payload, input, snippetsOnly);
  const happened = name => list(payload.events).findLast(event => event?.name === name);
  const pages = bySite(happened("page_found")?.data?.pages);
  const model = modelName(payload.model_used || payload.modelUsed);
  const rubricVersion = payload.rubric_version || payload.rubricVersion || null;

  const notChecked = [
    readingOf(material, input, happened("model_used")?.data?.shortened_to),
    sources.length > 0
      ? "News articles were read as short excerpts."
      : "No news article was found or read.",
    "Company registries were not queried, such as CDP or the EU emissions registry.",
  ];

  return {
    kind: "live",
    id,
    path: `/reports/${encodeURIComponent(id)}`,
    company,
    score,
    addsUp: complete,
    level: scoreLevel(score),
    verdict: text(payload.summary) || null,
    provisional: score !== null && sources.length === 0,
    label: [
      when ? `Live check, ${when}.` : "Live check.",
      snippetsOnly ? "Read from search previews, because no page of the company could be read." : "",
      model && score !== null ? `An AI gave the points (${model}${rubricVersion ? `, scale v${rubricVersion}` : ""}).` : "",
    ].filter(Boolean).join(" "),
    date: formatDay(ranAt),
    ranAt,
    parts,
    findings: list(payload.flags).filter(Boolean).map((flag, index) => liveFinding(flag, index, sources, eachPage(pages))),
    sources,
    notChecked,
    material,
    pages,
    pasted: input?.type === "claim" ? text(input.text) || null : null,
    rubricVersion,
    model,
  };
}

/** A citation that is ready to copy. */
export function citationOf(report) {
  const level = report.level ? `${report.level} risk of greenwashing` : "not scored";
  const what = report.kind === "sample" ? "Greenwashing Detector, example report" : "Greenwashing Detector, live report";
  const score = report.score === null ? "" : ` ${report.score} of 100,`;
  const basis = report.provisional ? " Provisional, no outside sources found." : "";
  const scale = report.rubricVersion ? ` Scale v${report.rubricVersion}.` : "";
  const date = report.date
    ? report.kind === "sample" ? ` Facts checked ${report.date}.` : ` Checked ${report.date}.`
    : "";
  return `${what}: ${report.company},${score} ${level}.${basis}${scale}${date}`.replace(/\s+/g, " ");
}

export const sourceCitation = source =>
  [source.title, source.origin, source.href].filter(Boolean).join(". ");
