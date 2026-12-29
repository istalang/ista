/**
 * Which of the design's colours a kind of token is written in, for code wherever the page shows
 * it: the read-only source view and a page's editor colour one program alike.
 *
 * A kind is the language server's (`semanticTypes`, editor/language-service); one not named here
 * is plain text.
 */

/** A colour of the design code is written in, by its token's name (page.css). */
export type CodeTone = 'ice' | 'amber' | 'fn' | 'ink' | 'mute';

/** Each kind of token to its colour. */
export const codeTones: Readonly<Record<string, CodeTone>> = {
  keyword: 'ice',
  string: 'amber',
  number: 'amber',
  function: 'fn',
  method: 'fn',
  type: 'ink',
  enumMember: 'ink',
  comment: 'mute',
  operator: 'mute',
};
