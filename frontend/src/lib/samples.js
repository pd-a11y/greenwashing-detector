// The five sample reports. They are bundled with the site, so they open at
// once and need no server. sampleReports.json is a copy of
// analysis/local_cache.json; sampleReports.test.jsx keeps the two identical.
import stored from "../data/sampleReports.json";
import { sampleReport } from "./report.js";

const SLUGS = { patagonia: "patagonia", tesla: "tesla", "h&m": "hm", bp: "bp", shell: "shell" };

/** All five, lowest score first. */
export const SAMPLES = Object.entries(stored)
  .map(([key, report]) => sampleReport(SLUGS[key], report))
  .sort((a, b) => a.score - b.score);

export const sampleBySlug = slug => SAMPLES.find(report => report.id === slug) || null;

const NAMES = {
  patagonia: "patagonia", "patagonia inc": "patagonia", "patagonia inc.": "patagonia",
  tesla: "tesla", "tesla inc": "tesla", "tesla inc.": "tesla",
  "h&m": "hm", "h & m": "hm", "h and m": "hm", hm: "hm", "h&m group": "hm",
  bp: "bp", "bp plc": "bp",
  shell: "shell", "shell plc": "shell",
};

/** The sample for a typed company name. Only these exact names count, never a part of a name. */
export function sampleByName(name) {
  const key = String(name ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  return Object.hasOwn(NAMES, key) ? sampleBySlug(NAMES[key]) : null;
}
