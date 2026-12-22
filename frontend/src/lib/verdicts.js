// What a finding can conclude, and how a source can relate to it.
// Every marker colour on the site comes from here or from TONES in parts.js.

export const VERDICTS = {
  contradicted:  { word: "Contradicted",  tone: "coral" },
  walked_back:   { word: "Walked back",   tone: "coral" },
  too_vague:     { word: "Too vague",     tone: "yellow" },
  not_there_yet: { word: "Not there yet", tone: "yellow" },
  backed_up:     { word: "Backed up",     tone: "mint" },
};

export const STANCES = {
  contradicts: { word: "Contradicts this claim", tone: "coral" },
  supports:    { word: "Supports this claim",    tone: "mint" },
  states:      { word: "States this claim",      tone: "plain" },
  context:     { word: "Only gives context",     tone: "plain" },
};
