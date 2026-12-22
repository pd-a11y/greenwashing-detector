// How a source is weighed. The numbers are the ones in
// analysis/packs/greenwash/pack.json; packParity.test.jsx keeps them in step.
// A weight ranks sources. It never changes the score.

export const WEIGHT_SHARES = { reliability: 0.45, recency: 0.2, relevance: 0.35 };

export const SOURCE_KINDS = {
  Filing:     { one: "A filing",             range: [0.85, 0.95], reliability: 0.9 },
  Database:   { one: "A database entry",     range: [0.8, 0.92],  reliability: 0.86 },
  News:       { one: "A news article",       range: [0.4, 0.8],   reliability: 0.6 },
  Document:   { one: "A report or website",  range: [0.45, 0.65], reliability: 0.55 },
  Linguistic: { one: "A wording analysis",   range: [0.3, 0.55],  reliability: 0.45 },
};

const isShare = value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
export const twoDecimals = value => value.toFixed(2);

/**
 * How one source got its weight, ready to show. Null when any of the numbers
 * is missing: a weight nobody can explain is not shown.
 */
export function explainWeight({ kind, weight, reliability, recency, relevance } = {}) {
  if (![weight, reliability, recency, relevance].every(isShare)) return null;
  const sum = WEIGHT_SHARES.reliability * reliability
    + WEIGHT_SHARES.recency * recency
    + WEIGHT_SHARES.relevance * relevance;
  const type = SOURCE_KINDS[kind];
  let rule = null;
  if (type && sum < type.range[0] - 0.005) {
    rule = `${type.one} never counts for less than ${twoDecimals(type.range[0])}.`;
  } else if (type && sum > type.range[1] + 0.005) {
    rule = `${type.one} never counts for more than ${twoDecimals(type.range[1])}.`;
  }
  return {
    total: twoDecimals(weight),
    rows: [
      { name: "Reliability", value: twoDecimals(reliability), share: twoDecimals(WEIGHT_SHARES.reliability) },
      { name: "Recency", value: twoDecimals(recency), share: twoDecimals(WEIGHT_SHARES.recency) },
      { name: "Relevance", value: twoDecimals(relevance), share: twoDecimals(WEIGHT_SHARES.relevance) },
    ],
    // Only worth showing when a rule moved the weight away from the plain sum.
    sum: rule ? twoDecimals(sum) : null,
    rule,
  };
}
