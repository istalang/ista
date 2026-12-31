/**
 * What a row of Logs says of its line (lines-logged.ts), in the columns of the drawing
 * (docs/work/playground/design-next/Next.dc.html, `.lr`): when, its kind, its words, what it gave,
 * and where it came from. One reading for the row and for the filter, so a line is found by what
 * is written on it.
 *
 * - **A call's kind is what its stand-in calls such a call** (`CallWords.noun`: a statement), as a
 *   logged line's is its level; the filter offers the plural of each.
 * - **What a call gave is its stand-in's words,** and of a module that crashed, the crash's.
 */

import { functionName, type Site } from '@istalang/ista/playground';
import { fieldsWords } from './fields-logged.ts';
import { isBad, type Line } from './lines-logged.ts';

export interface LineShown {
  /** What tells it from every other line of the run. */
  readonly key: string;
  readonly at: number;
  /** A level, or what a call is called. */
  readonly kind: string;
  readonly tone: 'quiet' | 'plain' | 'warned' | 'called' | 'bad';
  readonly text: string;
  /** The fields logged with it, in words; empty with none. */
  readonly fields: string;
  /** What a call gave; empty of a line logged. */
  readonly result: string;
  /** The author's line it came from, where code of theirs did it. */
  readonly site: Site | undefined;
  /** The stand-in whose own words it is, which no line of code said. */
  readonly standIn: string | undefined;
}

const CALL = 'call';

const levelTones = { debug: 'quiet', info: 'plain', warn: 'warned', error: 'bad' } as const;

export function lineShown(line: Line): LineShown {
  if (line.kind === 'log') {
    return {
      key: `log ${line.id}`,
      at: line.at,
      kind: line.level,
      tone: levelTones[line.level],
      text: line.text,
      fields: fieldsWords(line.fields, line.recorded),
      result: '',
      site: line.site,
      standIn: 'standIn' in line.by ? line.by.standIn : undefined,
    };
  }
  const { words, outcome } = line;
  return {
    key: `call ${line.call}`,
    at: line.asked,
    kind: words?.noun ?? CALL,
    tone: isBad(line) ? 'bad' : 'called',
    text: words?.title ?? functionName(line.key),
    fields: '',
    result: (outcome?.kind === 'crash' ? outcome.message : words?.result) ?? '',
    site: line.authorSite ?? line.site,
    standIn: undefined,
  };
}

/** Everything written on the row of `line`, lowered: what a filter's text is sought in. */
export const soughtIn = ({ text, fields, result }: LineShown): string =>
  `${text} ${fields} ${result}`.toLowerCase();

/** The kinds of call among `lines`, in the order first met: what the filter offers beside the logs. */
export const callKinds = (lines: readonly Line[]): readonly string[] => [
  ...new Set(lines.filter(({ kind }) => kind === 'call').map((line) => lineShown(line).kind)),
];
