// Hard words, each explained in one short sentence. A report explains a word
// once, where it comes up first.

export const GREENWASHING = { word: "Greenwashing", means: " means looking greener than you are." };

const WORDS = [
  { find: /\bnet[- ]zero\b/i, word: "Net zero", means: " means that no more climate gases go into the air than are taken out of it." },
  { find: /\bemissions?\b/i, word: "Emissions", means: " are gases that heat up the planet, such as CO2." },
  { find: /\b(climate|carbon)[- ]neutral\b/i, word: "Climate neutral", means: " or carbon neutral means making up for the climate gases that something causes, often by paying others to cut theirs." },
  { find: /\b1\.5\s?°C/i, word: "1.5°C", means: " is the limit for global warming that countries have agreed to aim for." },
  { find: /\bfiscal\b/i, word: "A fiscal year", means: " is a company’s own business year. It may not start in January." },
  { find: /\bscope 1\b/i, word: "Scope 1", means: " is what comes out of the company’s own sites and vehicles." },
  { find: /\bscope 2\b/i, word: "Scope 2", means: " comes from making the electricity and heat that the company buys." },
  { find: /\bscope 3\b/i, word: "Scope 3", means: " is everything else, such as suppliers and the use of the products." },
];

/** For each text, the hard words in it that no text before it had. */
export function explainOnce(texts) {
  const known = new Set();
  return texts.map(text => WORDS.filter(({ find, word }) => {
    if (known.has(word) || !find.test(text)) return false;
    known.add(word);
    return true;
  }));
}

/** The hard words of a text that opens on demand, without those in `seen`, which stands above it. */
export const newWords = (text, seen) => explainOnce([seen, text ?? ""])[1];
