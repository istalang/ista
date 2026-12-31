/**
 * Ista as Monaco knows it: the id its documents are of, registered before the first is made,
 * or Monaco makes it plain text.
 */

import { languages } from 'monaco-editor';

/** The id of the language, as the language server's client names its documents. */
export const languageId = 'ista';

/** Tells Monaco of the language, once. */
export function registerLanguage(): void {
  if (languages.getLanguages().every(({ id }) => id !== languageId)) {
    languages.register({ id: languageId, extensions: ['.ista'] });
  }
}
