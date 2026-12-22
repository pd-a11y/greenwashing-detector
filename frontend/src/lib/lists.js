// Small helpers for sentences. Lists as people write them: "1", "1 and 4", "1, 2 and 4".
const format = new Intl.ListFormat("en-GB");

export const inWords = items => format.format(items.map(String));

/** "Finding 1" or "Findings 1 and 4". */
export const numbered = (thing, numbers) => `${thing}${numbers.length > 1 ? "s" : ""} ${inWords(numbers)}`;

/** The same words with a capital letter at the start. */
export const upperFirst = words => words.charAt(0).toUpperCase() + words.slice(1);
