import { describe, it, expect } from "vitest";
import { formatDate, formatDateTime } from "../lib/dates.js";

describe("formatDate", () => {
  it("writes the day, the month in words and the year", () => {
    expect(formatDate("2026-12-22")).toBe("22 December 2026");
    expect(formatDate("2026-03-05T23:30:00-08:00")).toBe("5 March 2026");
  });

  it("says only what is known", () => {
    expect(formatDate("2026-12")).toBe("December 2026");
    expect(formatDate("2021")).toBe("2021");
  });

  it("returns null for anything that is not a date", () => {
    ["", "Unknown", null, undefined, "2026-13-01", "soon"].forEach(value => {
      expect(formatDate(value)).toBeNull();
    });
  });
});

describe("formatDateTime", () => {
  it("adds the time in the reader's own time zone", () => {
    const local = new Date(2026, 11, 22, 9, 5);
    expect(formatDateTime(local.toISOString())).toBe("22 December 2026, 09:05");
  });

  it("returns null without a time", () => {
    [null, undefined, "", "Unknown"].forEach(value => expect(formatDateTime(value)).toBeNull());
  });
});
