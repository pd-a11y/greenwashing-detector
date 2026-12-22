// The site states a few numbers about the project. Here they are counted in
// the repository, so a page can't go on claiming what is no longer true.
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FACTS } from "../lib/facts.js";

const folder = path => fileURLToPath(new URL(`../../../${path}/`, import.meta.url));
const golden = readdirSync(folder("analysis/evals/golden"))
  .filter(name => name.endsWith(".json"))
  .map(name => JSON.parse(readFileSync(folder("analysis/evals/golden") + name, "utf8")));

describe("numbers the site states", () => {
  it("counts the test cases of the scoring", () => {
    expect(golden).toHaveLength(FACTS.testCases);
    expect(golden.filter(item => item.expected.relevant)).toHaveLength(FACTS.scoringCases);
    expect(golden.filter(item => !item.expected.relevant)).toHaveLength(FACTS.refusalCases);
    expect(golden.filter(item => item.category === "injection")).toHaveLength(FACTS.trickCases);
  });

  it("counts the tests in a real browser", () => {
    const tests = readdirSync(folder("e2e/tests"))
      .filter(name => name.endsWith(".spec.js"))
      .flatMap(name => readFileSync(folder("e2e/tests") + name, "utf8").match(/^\s*test\(/gm) || []);
    expect(tests).toHaveLength(FACTS.browserTests);
  });
});
