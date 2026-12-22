// The related rules on "How it works". A site that judges other people's claims
// must not overstate its own legal authority.
import { describe, it, expect } from "vitest";
import { RULES } from "../lib/rules.js";
import { PARTS } from "../lib/parts.js";

const all = Object.values(RULES).flat();
const OFFICIAL = /^https:\/\/(eur-lex\.europa\.eu|www\.ifrs\.org|www\.globalreporting\.org|www\.ecfr\.gov|www\.ftc\.gov)\//;

describe("RULES", () => {
  it("has an answer for each of the five parts, even when no rule applies", () => {
    expect(Object.keys(RULES)).toEqual(PARTS.map(part => part.key));
    Object.values(RULES).forEach(rules => expect(rules.length).toBeGreaterThan(0));
  });

  it("links every rule to the official text", () => {
    all.filter(rule => rule.name).forEach(rule => expect(rule.href, rule.name).toMatch(OFFICIAL));
  });

  it("names no directive that never became law", () => {
    const words = JSON.stringify(RULES);
    expect(words).not.toMatch(/Green Claims Directive|GCD/);
  });

  it("does not say that a company broke a rule", () => {
    all.forEach(rule => expect(rule.text).not.toMatch(/violat|breach|illegal|non-complian/i));
  });
});
