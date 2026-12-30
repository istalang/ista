/**
 * How the page names what ran (playground/README.md, Page rules; the canvas, Words): a start by
 * its function, numbered among the starts of that function where it is not `main`; a context by
 * its function and its first input in a few words, `requestLeave, sara`, where its record told
 * them, with the name its program gave it shown beside, never inside.
 *
 * A function is named as its author wrote it (function-name.ts).
 */

import type { EventOf, RanBy } from '@istalang/ista/playground';
import { functionName } from './function-name.ts';
import { recordedTree } from './recorded.ts';
import { shortWords } from './written.ts';

/** What a page holds of who ran things: the starts and the contexts, each by name. */
export interface Ran {
  readonly starts: ReadonlyMap<string, EventOf<'start'>>;
  readonly contexts: ReadonlyMap<string, EventOf<'context'>>;
}

/** The start key of a program's `main`, as its session names that start. */
const MAIN = 'main';

/**
 * A start: `main`, or its function and its number among the run's starts of that function, in
 * the order they began: `requestLeave 1`.
 */
export function startWords(start: EventOf<'start'>, { starts }: Pick<Ran, 'starts'>): string {
  const called = functionName(start.function);
  if (start.name === MAIN) {
    return called;
  }
  const alike = [...starts.values()].filter((each) => each.function === start.function);
  return `${called} ${alike.findIndex(({ name }) => name === start.name) + 1}`;
}

/** How long a context's first input is written in its name before it is cut. */
const shortLength = 24;

const cut = (words: string): string =>
  words.length > shortLength ? `${words.slice(0, shortLength)}…` : words;

/**
 * A context: the function its block calls and that call's first input in a few words, where its
 * event gives them; else the name its program gave it.
 */
export function contextWords({ name, function: called, input }: EventOf<'context'>): string {
  if (called === undefined) {
    return name;
  }
  const given = input === undefined ? undefined : shortWords(recordedTree(input));
  return given === undefined ? functionName(called) : `${functionName(called)}, ${cut(given)}`;
}

/** The name a context's program gave it, where its words are not that name already. */
export const contextOwnName = (context: EventOf<'context'>): string | undefined =>
  context.function === undefined ? undefined : context.name;

/** How `ran` stands, as the page last heard; undefined where it holds nothing of it. */
export function standingOf(
  ran: RanBy,
  { starts, contexts }: Ran,
): EventOf<'start' | 'context'> | undefined {
  return 'start' in ran ? starts.get(ran.start) : contexts.get(ran.context);
}

/** What `ran` names, in the page's words; its bare name where the page holds nothing of it. */
export function ranWords(ran: RanBy, held: Ran): string {
  if ('start' in ran) {
    const start = held.starts.get(ran.start);
    return start === undefined ? ran.start : startWords(start, held);
  }
  const context = held.contexts.get(ran.context);
  return context === undefined ? ran.context : contextWords(context);
}
