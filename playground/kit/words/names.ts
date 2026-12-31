/**
 * How the page names what ran (playground/README.md, Page rules; the canvas, Words): a start by
 * its function, numbered among the starts of that function where it is not `main`; a context by
 * the call it runs, `requestLeave(sara)`, where its record told
 * it, with the name its program gave it shown beside, never inside. One a start of the page's
 * made (`startedBy`) was named by no program: beside it is its function and its number among
 * those, as a start's. A job a context delegated is named as its context: its work is on that
 * context's track (the canvas, A job's work).
 *
 * A function is named as its author wrote it (function-name.ts).
 */

import type { EventOf, RanBy, Track } from '@istalang/ista/playground';
import { functionName, streamOf, trackOf } from '@istalang/ista/playground';
import { recordedTree } from './recorded.ts';
import { shortWords, wordsOf } from './written.ts';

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

type Runs = Pick<EventOf<'context'>, 'function' | 'inputs'>;

/** How long what a call was given is written in its name, between its brackets, in characters. */
export const givenLength = 32;

const TOO_LONG = '...';
const BETWEEN = ', ';

/** An input as the page writes a value: whole, and in the few words it has for a name, if any. */
interface Given {
  readonly whole: string;
  readonly short: string | undefined;
}

/**
 * `inputs` in no more than `givenLength` characters, each the first of these that fits beside
 * the rest: whole, as the page writes a value; its few words (`shortWords`: a struct by its first
 * field, `sara`); `...`, its place kept. Where not even that fits, one `...` stands for it and
 * all after it: room for that last one is kept as each is written.
 */
function givenWords(inputs: readonly Given[]): string {
  const written: string[] = [];
  let used = 0;
  for (const [at, { whole, short }] of inputs.entries()) {
    const before = written.length === 0 ? 0 : BETWEEN.length;
    const after = at === inputs.length - 1 ? 0 : BETWEEN.length + TOO_LONG.length;
    const room = givenLength - used - before - after;
    const words = [whole, short, TOO_LONG].find(
      (each) => each !== undefined && each.length <= room,
    );
    if (words === undefined) {
      written.push(TOO_LONG);
      break;
    }
    written.push(words);
    used += before + words.length;
  }
  return written.join(BETWEEN);
}

const givenOf = (inputs: Runs['inputs']): readonly Given[] | undefined =>
  inputs?.map((input) => {
    const written = recordedTree(input);
    return { whole: wordsOf(written), short: shortWords(written) };
  });

/**
 * What a context or a job runs, as the call it is: `test("2.4", "europe")`, its function never
 * cut and what it was given in `givenLength` characters at most (`givenWords`). The function
 * alone where what it was given is not told, a block's most of all; none where its event gives
 * no function yet.
 */
export function runsWords({ function: called, inputs }: Runs): string | undefined {
  const given = givenOf(inputs);
  const name = called === undefined ? undefined : functionName(called);
  return name === undefined || given === undefined ? name : `${name}(${givenWords(given)})`;
}

/** `runsWords` with every input whole, whatever its length: what a name's title says. */
export function runsWhole({ function: called, inputs }: Runs): string | undefined {
  const given = givenOf(inputs)?.map(({ whole }) => whole);
  const name = called === undefined ? undefined : functionName(called);
  return name === undefined || given === undefined ? name : `${name}(${given.join(BETWEEN)})`;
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
