// The five sample reports. They are bundled with the site, so they open at
// once and need no server. sampleReports.json is a copy of
// analysis/local_cache.json; sampleReports.test.jsx keeps the two identical.
import stored from "../data/sampleReports.json";
import { sampleReport } from "./report.js";

const SLUGS = { patagonia: "patagonia", tesla: "tesla", "h&m": "hm", bp: "bp", shell: "shell" };

/** Not everybody knows these names: `what` they sell, for a list, and `who` they are, for a report. */
const ABOUT = {
  patagonia: { what: "Outdoor clothing", who: "Patagonia is a US company that makes outdoor clothing." },
  tesla: { what: "Electric cars", who: "Tesla is a US company that makes electric cars." },
  hm: { what: "Clothing shops", who: "H&M is a Swedish company with clothing shops in many countries." },
  bp: { what: "Oil and gas", who: "BP is a British oil and gas company. The letters once stood for British Petroleum." },
  shell: { what: "Oil and gas", who: "Shell is a British oil and gas company." },
};

/** All five, lowest score first. */
export const SAMPLES = Object.entries(stored)
  .map(([key, report]) => ({ ...sampleReport(SLUGS[key], report), about: ABOUT[SLUGS[key]] }))
  .sort((a, b) => a.score - b.score);

export const sampleBySlug = slug => SAMPLES.find(report => report.id === slug) || null;

const NAMES = {
  patagonia: "patagonia",
  tesla: "tesla", "tesla motors": "tesla",
  "h&m": "hm", hm: "hm", "hennes&mauritz": "hm", "h&m hennes&mauritz": "hm",
  bp: "bp", "british petroleum": "bp",
  shell: "shell", "royal dutch shell": "shell",
};

/** "Tesla, Inc." and "tesla" are the same name, and so are "H and M" and "H & M". */
const keyOf = name => String(name ?? "").toLowerCase()
  .replace(/[.,]/g, "")
  .replace(/\s*(&|\band\b)\s*/g, "&")
  .replace(/\s+/g, " ").trim()
  .replace(/( (inc|plc|ltd|ab|group|company|\(publ\)))+$/, "");

/** The sample for a typed company name. Only these exact names count, never a part of a name. */
export function sampleByName(name) {
  const key = keyOf(name);
  return Object.hasOwn(NAMES, key) ? sampleBySlug(NAMES[key]) : null;
}

/** How many letters are missing, added, wrong or swapped with the next one. */
function mistakes(a, b) {
  const rows = [Array.from({ length: b.length + 1 }, (_, at) => at)];
  for (let i = 1; i <= a.length; i += 1) {
    rows[i] = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const same = a[i - 1] === b[j - 1];
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }
  return rows[a.length][b.length];
}

/** The sample someone may have meant: "Telsa" is close to Tesla. Only for asking, never for opening. */
export function sampleLike(name) {
  const key = keyOf(name);
  const close = Object.keys(NAMES).find(known => known.length > 3 && mistakes(key, known) <= (known.length > 6 ? 2 : 1));
  return close ? sampleBySlug(NAMES[close]) : null;
}
