// Numbers about the project that the site states. facts.test.jsx counts them
// in the repository, so the page can't drift away from the code.
export const FACTS = {
  testCases: 23,      // analysis/evals/golden/*.json
  scoringCases: 15,   // of those, the cases that reach the scoring
  trickCases: 3,      // of the scoring cases, the prompt injections
  refusalCases: 8,    // the cases that must be turned away
  browserTests: 50,   // test( in e2e/tests
};
