/**
 * The editor's colours, by the kinds of token the language server tells apart: Monaco colours a
 * program from the server's semantic tokens alone, with no grammar of its own, and its stock
 * themes name no colour for most of the server's kinds (a function has none).
 *
 * One rule per kind the server announces (`semanticTypes`, editor/language-service), a light and a
 * dark colour each. The colours are this file's until the page's design tokens name the editor's
 * (docs/work/playground/debts.md).
 */

import type { editor } from 'monaco-editor';

/** Each kind of token the server tells apart, to its colour on light and on dark. */
const colours = {
  keyword: ['7c3aed', 'c4b5fd'],
  type: ['0f766e', '5eead4'],
  struct: ['0f766e', '5eead4'],
  enum: ['0f766e', '5eead4'],
  interface: ['0f766e', '5eead4'],
  typeParameter: ['0e7490', '67e8f9'],
  function: ['1d4ed8', '93c5fd'],
  method: ['1d4ed8', '93c5fd'],
  parameter: ['9a3412', 'fdba74'],
  variable: ['1f2937', 'e5e7eb'],
  property: ['374151', 'd1d5db'],
  enumMember: ['0369a1', '7dd3fc'],
  namespace: ['4b5563', '9ca3af'],
  decorator: ['a16207', 'fde047'],
  label: ['a16207', 'fde047'],
  string: ['15803d', '86efac'],
  number: ['b45309', 'fcd34d'],
  regexp: ['be123c', 'fda4af'],
  comment: ['6b7280', '9ca3af'],
  operator: ['4b5563', '9ca3af'],
} as const satisfies Record<string, readonly [light: string, dark: string]>;

/** The theme of `base` colouring each kind of token. */
function themeOn(base: 'vs' | 'vs-dark'): editor.IStandaloneThemeData {
  return {
    base,
    inherit: true,
    colors: {},
    rules: Object.entries(colours).map(([token, [light, dark]]) => ({
      token,
      foreground: base === 'vs' ? light : dark,
    })),
  };
}

/** The editor's themes, by the name Monaco knows each by. */
export const editorThemes = {
  'ista-light': themeOn('vs'),
  'ista-dark': themeOn('vs-dark'),
} as const;
