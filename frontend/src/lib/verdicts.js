// What a finding can conclude, and how a source can relate to it.
// Every marker colour on the site comes from here or from TONES in parts.js.

export const VERDICTS = {
  contradicted:  { word: "Others disagree", tone: "bad" },
  walked_back:   { word: "Dropped",         tone: "bad" },
  too_vague:     { word: "Not clear",       tone: "warn" },
  not_there_yet: { word: "Not there yet",   tone: "warn" },
  backed_up:     { word: "Others agree",    tone: "ok" },
};

export const STANCES = {
  contradicts: { word: "Disagrees with this",    tone: "bad" },
  supports:    { word: "Agrees with this",       tone: "ok" },
  states:      { word: "This is where it says so", tone: "plain" },
  context:     { word: "Background only",        tone: "plain" },
};
