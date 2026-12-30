/**
 * A word as it begins a sentence, a badge or a tab: the page keeps its words in lower case, as
 * they stand within a sentence, and raises the first letter where one opens something. One home,
 * so a word is never kept in both cases.
 */

/** `word` with its first letter a capital: `warn` as `Warn`. */
export const capital = (word: string): string => `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
