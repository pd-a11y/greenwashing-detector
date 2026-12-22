// How much of a text is read. The server cuts at the same numbers.
export const PAGE_LIMIT = 8000;    // of a web page, in analysis/scraper.py
export const TEXT_LIMIT = 20000;   // of a text it is given, in analysis/sanitize.py
export const NAME_LIMIT = 120;     // of a company name. The server refuses one above 200, in backend/routes/analyze.py

/** 20000 → "20,000" */
export const thousands = value => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** The start of a text. Half characters, at the cut or from a broken font, are left out. */
export const firstPart = (text, limit = TEXT_LIMIT) => text.slice(0, limit).replace(/\p{Cs}/gu, "");

/** A company name as it is sent and shown. */
export const tidyName = name => firstPart(name.trim().replace(/\s+/g, " "), NAME_LIMIT);

/** A long text up to about `limit` characters, ending after a whole word. */
export const opening = (text, limit) =>
  (text.length > limit ? `${firstPart(text, limit).replace(/\s+\S*$/, "")} …` : text);
