/** A slash literal (§3.1) ends at the first unpaired slash outside a character class. Pairing
 * happens before interpreting a delimiter escape, so two backslashes leave the next slash free. */
import type { Diagnostic } from '../../foundation/diagnostics/diagnostic.ts';
import type { Token } from '../syntax/tokens/index.ts';
import {
  endsLine,
  identifierRunEnd,
  isInlineWhitespace,
  letterRunEnd,
} from '../syntax/tokens/lexical/characters.ts';
import { endsOperand } from '../syntax/tokens/operand-ends.ts';
import { scannerDiagnostics } from './diagnostics.ts';
import type { ScannedLexeme } from './lexeme.ts';

/**
 * Whether the slash at `start` opens a regex (§3.1): no operand stands before it, or it stands
 * first on its line glued to what follows. Elsewhere it divides. The text alone decides, so every
 * source tool reads a slash as the parser does.
 */
export function startsRegex(
  text: string,
  start: number,
  previous: Token | undefined,
  firstOnLine: boolean,
): boolean {
  if (text[start] !== '/' || text[start + 1] === '/') {
    return false;
  }
  return !endsOperand(previous) || (firstOnLine && gluesSlash(text, start));
}

/** Whether the slash at `start` is glued to what follows it: first on its line it then opens a
 * regex whatever stands before, where one a space follows would divide. */
export function gluesSlash(text: string, start: number): boolean {
  return !(endsLine(text, start + 1) || isInlineWhitespace(text[start + 1]));
}

/**
 * The regex whose opening slash is at `start`, after `previous`, unterminated where its line ends
 * first: after a `>` the report says how a division is written.
 */
export function scanRegex(
  text: string,
  start: number,
  previous: Token | undefined,
  diagnostics: Diagnostic[],
): ScannedLexeme {
  const patternEnd = patternEndOf(text, start + 1);
  const end = text[patternEnd] === '/' ? letterRunEnd(text, patternEnd + 1) : patternEnd;
  if (text[patternEnd] !== '/') {
    diagnostics.push(scannerDiagnostics.unterminatedRegex({ start, end }, closesAngle(previous)));
  }
  const flags = readFlags(text.slice(patternEnd + 1, end), patternEnd + 1, diagnostics);
  const pattern = text
    .slice(start + 1, patternEnd)
    .replace(/\\[^\r\n]/gu, (pair) => (pair === '\\/' ? '/' : pair));
  const value = flags.length === 0 ? pattern : `(?${flags})${pattern}`;
  return { end, token: { kind: 'regex', value } };
}

/** Whether `token` ends in a `>`: `>>` is one token here, which closes two lists of type arguments. */
function closesAngle(token: Token | undefined): boolean {
  return token?.kind === '>' || token?.kind === '>>';
}

/** Where the pattern from `from` ends: its closing slash, or its line's end if none closes it. */
function patternEndOf(text: string, from: number): number {
  let at = from;
  while (!endsLine(text, at) && text[at] !== '/') {
    at = text[at] === '[' ? classEndOf(text, at) : afterUnit(text, at);
  }
  return at;
}

/** Past the class `opener` opens: past its `]`, or at its line's end if none closes it. */
function classEndOf(text: string, opener: number): number {
  let at = firstClassMember(text, opener);
  while (!endsLine(text, at) && text[at] !== ']') {
    at = text[at] === '[' ? afterClassBracket(text, at) : afterUnit(text, at);
  }
  return endsLine(text, at) ? at : at + 1;
}

/** Past one character, or past a backslash and the character it pairs with. */
function afterUnit(text: string, at: number): number {
  return text[at] === '\\' && !endsLine(text, at + 1) ? at + 2 : at + 1;
}

/** A leading `]` is itself a class member, including after the negating caret. */
function firstClassMember(text: string, opener: number): number {
  const first = text[opener + 1] === '^' ? opener + 2 : opener + 1;
  return text[first] === ']' ? first + 1 : first;
}

/** Inside a class, `[` is literal except in a POSIX member such as `[:digit:]`.
 * Only its delimiters matter here. RE2 decides whether the name exists. */
function afterClassBracket(text: string, opener: number): number {
  if (text[opener + 1] !== ':') {
    return opener + 1;
  }
  const afterColon = opener + 2;
  const name = text[afterColon] === '^' ? afterColon + 1 : afterColon;
  const end = identifierRunEnd(text, name);
  return end > name && text.startsWith(':]', end) ? end + 2 : opener + 1;
}

const supportedFlags = 'ims';

/** Flags are a set. Only their source diagnostics depend on their written order. */
function readFlags(flags: string, start: number, diagnostics: Diagnostic[]): string {
  const seen = new Set<string>();
  for (const [index, flag] of [...flags].entries()) {
    const span = { start: start + index, end: start + index + 1 };
    if (seen.has(flag)) {
      diagnostics.push(scannerDiagnostics.duplicateRegexFlag(span, flag));
    } else if (!supportedFlags.includes(flag)) {
      diagnostics.push(scannerDiagnostics.invalidRegexFlag(span, flag));
    }
    seen.add(flag);
  }
  return [...supportedFlags].filter((flag) => seen.has(flag)).join('');
}
