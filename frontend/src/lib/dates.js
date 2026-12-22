// Dates as people read them: "22 December 2026".
// A date without a time is never shifted by the reader's time zone.

const MONTHS = [
  "January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December",
];

/** "2026-12-22" → "22 December 2026", "2026-12" → "December 2026". Unknown → null. */
export function formatDate(value) {
  const match = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(String(value ?? "").trim());
  if (!match) return null;
  const [, year, month, day] = match;
  const name = month ? MONTHS[Number(month) - 1] : null;
  if (!month) return year;
  if (!name) return null;
  return day ? `${Number(day)} ${name} ${year}` : `${name} ${year}`;
}

const hasTime = value => /\d[T ]\d/.test(String(value ?? ""));

/** An ISO time → "22 December 2026", the day it was where the reader is. */
export function formatDay(value) {
  if (!hasTime(value)) return formatDate(value);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** An ISO time → "22 December 2026, 14:05" in the reader's own time zone. */
export function formatDateTime(value) {
  const day = formatDay(value);
  if (!day || !hasTime(value)) return day;
  const date = new Date(value);
  const pad = number => String(number).padStart(2, "0");
  return `${day}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
