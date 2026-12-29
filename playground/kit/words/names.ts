/**
 * How the page names what ran (docs/work/playground/design.md §4.2; the canvas, Words): a start by
 * its function, with its number when started beside others; a context by its function and first
 * input where its event gives them, with the name its program gave it beside.
 *
 * A function is named as its author wrote it: a start key and a trace spell it whole
 * (`/pkg/main.requestLeave(/pkg/main.Leave)`), and a person reads `requestLeave`.
 */

import type { EventOf, RanBy } from '@istalang/ista/playground';
import { functionName } from './function-name.ts';
import { recordedWords } from './recorded.ts';

const numbered = /#(?<number>\d+)$/u;

/** A start: `main`, or its function and its number among the run's starts. */
export function startWords({ name, function: key }: EventOf<'start'>): string {
  const number = numbered.exec(name)?.groups?.number;
  return number === undefined ? functionName(key) : `${functionName(key)} ${number}`;
}

/**
 * A context: the function its block calls with that call's first input, where its event gives
 * them, and the name its program gave it beside; else that name alone.
 */
export function contextWords({ name, function: called, input }: EventOf<'context'>): string {
  if (called === undefined) {
    return name;
  }
  const given = input === undefined ? '' : recordedWords(input);
  return `${functionName(called)}(${given}) · ${name}`;
}

/** What a page holds of who ran things: the starts and the contexts, each by name. */
export interface Ran {
  readonly starts: ReadonlyMap<string, EventOf<'start'>>;
  readonly contexts: ReadonlyMap<string, EventOf<'context'>>;
}

/** How `ran` stands, as the page last heard; undefined where it holds nothing of it. */
export function standingOf(
  ran: RanBy,
  { starts, contexts }: Ran,
): EventOf<'start' | 'context'> | undefined {
  return 'start' in ran ? starts.get(ran.start) : contexts.get(ran.context);
}

/** What `ran` names, in the page's words; its bare name where the page holds nothing of it. */
export function ranWords(ran: RanBy, { starts, contexts }: Ran): string {
  if ('start' in ran) {
    const start = starts.get(ran.start);
    return start === undefined ? ran.start : startWords(start);
  }
  const context = contexts.get(ran.context);
  return context === undefined ? ran.context : contextWords(context);
}
