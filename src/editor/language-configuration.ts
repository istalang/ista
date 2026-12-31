/**
 * What an editor needs of the language that no server answers: its comment, its brackets and
 * pairs, what a word is, and where a line's indentation grows and shrinks.
 *
 * Its one home is the file VS Code reads in the extension
 * (.vscode/extensions/ista/language-configuration.json), which an extension must hold as that
 * file. So it is imported here as data, for an editor that is no VS Code (the playground's
 * Monaco) to be given the same: a pattern is a string in it, as VS Code writes one, for whoever
 * takes it to make of it what its editor asks.
 */

import configuration from '../../.vscode/extensions/ista/language-configuration.json' with {
  type: 'json',
};

/** The language's configuration, in the shape of VS Code's `language-configuration.json`. */
export const languageConfiguration = configuration;
