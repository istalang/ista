/**
 * How the page names what ran (playground/README.md, Page rules; the canvas, Words): a start by
 * its function, numbered among the starts of that function where it is not `main`; a context by
 * its function and its first input in a few words, `requestLeave, sara`, where its record told
 * them, with the name its program gave it shown beside, never inside. One a start of the page's
 * made (`startedBy`) was named by no program: beside it is its function and its number among
 * those, as a start's. A job a context delegated is named as its context: its work is on that
 * context's track (the canvas, A job's work).
 *
 * A function is named as its author wrote it (function-name.ts).
 */

import type { EventOf, RanBy, Track } from '@istalang/ista/playground';
import { functionName, streamOf, trackOf } from '@istalang/ista/playground';
import { recordedTree } from './recorded.ts';
import { shortWords } from './written.ts';

/** What a page holds of who ran things: the starts and the contexts, each by name. */
export interface Ran {
  readonly starts: ReadonlyMap<string, EventOf<'start'>>;
  readonly contexts: ReadonlyMap<string, EventOf<'context'>>;
}

/** `Ran`, with each attempt of a job a context delegated, by its stream's name. */
export interface RanWithJobs extends Ran {
  readonly jobs: ReadonlyMap<string, EventOf<'job'>>;
}

/**
 * A start: `main`, or its function and its number among the run's starts of that function, in
 * the order they began: `requestLeave 1`.
 */
export function startWords(start: EventOf<'start'>, { starts }: Pick<Ran, 'starts'>): string {
  const called = functionName(start.function);
  if (start.isMain) {
    return called;
  }
  return `${called} ${numberAmong(start, starts.values())}`;
}

/** The number of `one` among `all` that run its function, in the order they began, from 1. */
function numberAmong<Named extends { readonly name: string; readonly function?: string }>(
  one: Named,
  all: Iterable<Named>,
): number {
  const alike = [...all].filter((each) => each.function === one.function);
  return alike.findIndex(({ name }) => name === one.name) + 1;
}

/** How long a context's first input is written in its name before it is cut. */
const shortLength = 24;

const cut = (words: string): string =>
  words.length > shortLength ? `${words.slice(0, shortLength)}…` : words;

/**
 * What a context or a job runs: the function its block calls and that call's first input in a
 * few words; none where its event gives no function yet.
 */
export function runsWords({
  function: called,
  input,
}: Pick<EventOf<'context'>, 'function' | 'input'>): string | undefined {
  if (called === undefined) {
    return undefined;
  }
  const given = input === undefined ? undefined : shortWords(recordedTree(input));
  return given === undefined ? functionName(called) : `${functionName(called)}, ${cut(given)}`;
}

/** A context: what it runs (`runsWords`), else the name its program gave it. */
export const contextWords = (context: EventOf<'context'>): string =>
  runsWords(context) ?? context.name;

/**
 * The name shown beside a context's words, where they are not that name already: the one its
 * program gave it. One a start of the page's made (`startedBy`), a person's or a stand-in's, has
 * the session's key for a name: `requestLeave 1`, its number among those so started.
 */
export function contextOwnName(
  context: EventOf<'context'>,
  { contexts }: Pick<Ran, 'contexts'>,
): string | undefined {
  const { name, function: called, startedBy } = context;
  if (called === undefined) {
    return undefined;
  }
  if (startedBy === undefined) {
    return name;
  }
  const started = [...contexts.values()].filter((each) => each.startedBy !== undefined);
  return `${functionName(called)} ${numberAmong(context, started)}`;
}

/** How `ran` stands, as the page last heard; undefined where it holds nothing of it. */
export function standingOf(ran: Track, held: RanWithJobs): EventOf<'start' | 'context'> | undefined;
export function standingOf(
  ran: RanBy,
  held: RanWithJobs,
): EventOf<'start' | 'context' | 'job'> | undefined;
export function standingOf(
  ran: RanBy,
  { starts, contexts, jobs }: RanWithJobs,
): EventOf<'start' | 'context' | 'job'> | undefined {
  if ('job' in ran) {
    return jobs.get(streamOf(ran));
  }
  return 'start' in ran ? starts.get(ran.start) : contexts.get(ran.context);
}

/**
 * What `ran` names, in the page's words, a job as its context; its bare name where the page holds
 * nothing of it.
 */
export function ranWords(ran: RanBy, held: Ran): string {
  const track = trackOf(ran);
  if ('start' in track) {
    const start = held.starts.get(track.start);
    return start === undefined ? track.start : startWords(start, held);
  }
  const context = held.contexts.get(track.context);
  return context === undefined ? track.context : contextWords(context);
}
