// The text of a PDF, read in the browser. The file itself never leaves it.
//
// pdf.js is large, so it is only loaded once someone has chosen a file. It
// reads page by page and stops when there is as much text as the server uses.
import { firstPart, opening, TEXT_LIMIT } from "./limits.js";

// The server turns away anything shorter (min_chars in pack.json), and a scan
// often carries a few stray letters.
const FEWEST_LETTERS = 40;
// For one step, such as a page. In a browser it can't run in, pdf.js may say nothing at all.
const ANSWER_WITHIN = 30_000;

// The build for older browsers. The other one uses functions they don't have,
// such as Promise.try, and then never finishes reading.
async function loadReader() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc =
    new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).href;
  return pdfjs;
}

async function inTime(step) {
  let timer;
  const tooLate = new Promise((_, fail) => {
    timer = setTimeout(() => fail(new Error("The worker doesn’t answer.")), ANSWER_WITHIN);
  });
  try {
    return await Promise.race([step, tooLate]);
  } finally {
    clearTimeout(timer);
  }
}

const tidy = text => text
  .replace(/[^\S\n]+/g, " ")
  .replace(/ ?\n ?/g, "\n")
  .replace(/\n{3,}/g, "\n\n")
  .trim();

async function textOfPage(pdf, number) {
  const page = await pdf.getPage(number);
  const { items } = await page.getTextContent();
  return tidy(items.map(item => item.str + (item.hasEOL ? "\n" : "")).join(""));
}

async function readPages(pdf) {
  const pages = pdf.numPages;
  let text = "";
  let pagesRead = 0;
  while (pagesRead < pages && text.length < TEXT_LIMIT) {
    pagesRead += 1;
    text = [text, await inTime(textOfPage(pdf, pagesRead))].filter(Boolean).join("\n\n");
  }
  if ((text.match(/\p{L}/gu) || []).length < FEWEST_LETTERS) return { status: "unreadable" };
  return { status: "read", text: firstPart(text), length: text.length, pages, pagesRead };
}

/**
 * Never throws. The answer is one of
 *   { status: "read", text, length, pages, pagesRead }  length is before the cut
 *   { status: "unreadable" }  no text, a scan, locked, broken or not a PDF
 *   { status: "no_reader" }   pdf.js itself could not be loaded, or doesn't answer
 */
export async function readPdf(file) {
  let task;
  try {
    const pdfjs = await loadReader();
    const data = new Uint8Array(await file.arrayBuffer());
    task = pdfjs.getDocument({ data, verbosity: pdfjs.VerbosityLevel.ERRORS });
  } catch {
    return { status: "no_reader" };
  }
  try {
    return await readPages(await inTime(task.promise));
  } catch (error) {
    return { status: /worker/i.test(error?.message) ? "no_reader" : "unreadable" };
  } finally {
    task.destroy();
  }
}

/** The first lines with words in them, to recognise the file by. */
export function firstLines(text) {
  // A line that starts with a small letter only goes on where the page was full.
  const lines = text.slice(0, 2000).replace(/\n+(?=\p{Ll})/gu, " ").split("\n");
  return opening(lines.filter(line => /\p{L}{2}/u.test(line)).slice(0, 4).join("\n"), 320);
}

const NOT_A_NAME = new Set([
  "annual", "climate", "corporate", "csr", "en", "english", "environmental", "esg", "final",
  "integrated", "online", "report", "reporting", "reports", "responsibility", "statement",
  "summary", "sustainability", "web",
]);
const JOINERS = new Set(["and", "for", "of", "the"]);

/**
 * "example-energy-report.pdf" → "Example Energy". A guess for the person to
 * correct, and empty when nothing in the file name can be a company.
 */
export function companyFromFileName(fileName) {
  const words = fileName.replace(/\.pdf$/i, "").replace(/%20/g, " ")
    .split(/[\s_\-+.,()[\]]+/)
    .filter(word => word && !NOT_A_NAME.has(word.toLowerCase()) && !/^(fy|v)?\d+$/i.test(word));
  while (JOINERS.has(words[0]?.toLowerCase())) words.shift();
  while (JOINERS.has(words.at(-1)?.toLowerCase())) words.pop();
  const guess = words.join(" ");
  return guess === guess.toLowerCase()
    ? guess.replace(/(^|\s)\p{L}/gu, letter => letter.toUpperCase())
    : guess;
}
