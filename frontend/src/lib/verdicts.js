// What a finding can conclude, and how a source can relate to it.
// Every marker colour on the site comes from here or from TONES in parts.js.

export const VERDICTS = {
  contradicted:  { word: "Others disagree", tone: "coral" },
  walked_back:   { word: "Dropped",         tone: "coral" },
  too_vague:     { word: "Not clear",       tone: "yellow" },
  not_there_yet: { word: "Not there yet",   tone: "yellow" },
  backed_up:     { word: "Others agree",    tone: "mint" },
};

export const STANCES = {
  contradicts: { word: "Disagrees with this",    tone: "coral" },
  supports:    { word: "Agrees with this",       tone: "mint" },
  states:      { word: "This is where it says so", tone: "plain" },
  context:     { word: "Background only",        tone: "plain" },
};
