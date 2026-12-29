/**
 * How the page names what ran (docs/work/playground/design.md §4.2; the canvas, Words): a start by
 * its function, with its number when started beside others; a context by its function and first
 * input where its event gives them, with the name its program gave it beside.
 *
 * A function is named as its author wrote it: a start key and a trace spell it whole
 * (`/pkg/main.requestLeave(/pkg/main.Leave)`), and a person reads `requestLeave`.
 */

import type { EventOf, RanBy } from '@istalang/ista/playground';

const parameters = /\(.*$/su;
const module = /^.*\./u;

/** The name of the function a start key, an extern key or a trace's function spells. */
export function functionName(key: string): string {
  return key.replace(parameters, '').replace(module, '');
}

const numbered = /#(?<number>\d+)$/u;

/** A start: `main`, or its function and its number among the run's starts. */
export function startWords({ name, function: key }: EventOf<'start'>): string {
  const number = numbered.exec(name)?.groups?.number;
  return number === undefined ? functionName(key) : `${functionName(key)} ${number}`;
}

/**
 * A context: the name its program gave it. Its function and first input take its place once the
 * context's event carries them (the statement record's, P4b).
 */
export function contextWords({ name }: EventOf<'context'>): string {
  return name;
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
