/**
 * What a context's commit says of the calls into it (runtime `Commit.calls`), as its session
 * tells it (contracts.md §7): a call the program itself makes into a context, a return whose step
 * the record dropped, several calls told by one commit, a call that panics, and what a run's end
 * leaves open: a crash in a context's job, a start stopped, the starts beside them.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { ownerOf } from '../../history/stretches.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { int } from '../record/statement-record.test-kit.ts';
import { sessionTest } from '../session.test-kit.ts';

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

/** What happened in `stream`, a word a moment, a call by its function and a return by its value. */
const told = (moments: readonly EventOf<'moment'>[], stream: string) =>
  moments
    .filter((moment) => moment.stream === stream)
    .map(({ what }) => {
      if (what.kind === 'called') {
        return `called ${what.function}`;
      }
      return what.kind === 'returned' ? ['returned', what.value] : what.kind;
    });

/** `main` calling `twice` in the context "a", then again once it rests. */
const calledAgain = program(
  runtimeImport,
  'ista async fn twice(n: Int) -> Int: n * 2',
  'live async fn main() -> Int:',
  '  const first = await runtime.once("a") twice(1)',
  '  const second = await runtime.run("a") twice(5)',
  '  first + second',
);

describe('a call the program makes into a context that stands', () => {
  it('is a called moment naming its function, and returned with its value', async () => {
    const { startMain, ended } = testing(buildOf(calledAgain));
    await startMain();
    const { moments, contexts, starts } = await ended();
    expect(told(moments, 'context:a')).toEqual([
      'began',
      ['returned', int(2)],
      'saved',
      'called /pkg/main.twice',
      ['returned', int(10)],
      'saved',
    ]);
    expect(contexts.get('a')).toMatchObject({ state: 'returned', returned: int(10) });
    expect(starts.get('main')).toMatchObject({ state: 'returned', returned: int(12) });
  });
});

/** `main` making three calls into the context "a" before it awaits any. */
const calledAtOnce = program(
  runtimeImport,
  'ista async fn twice(n: Int) -> Int: n * 2',
  'ista async fn thrice(n: Int) -> Int: n * 3',
  'live async fn main() -> Int:',
  '  const first = runtime.once("a") twice(1)',
  '  const second = runtime.run("a") thrice(5)',
  '  const third = runtime.run("a") twice(7)',
  '  (await first) + (await second) + (await third)',
);

describe('several calls into a context told by one commit', () => {
  it('are each a moment: every call by its function, every return with its value', async () => {
    const { startMain, ended } = testing(buildOf(calledAtOnce));
    await startMain();
    const { moments, contexts, starts } = await ended();
    const ofContext = told(moments, 'context:a');
    // The call that made the context began it; the two after are called, each by its own name.
    expect(ofContext[0]).toBe('began');
    expect(
      ofContext.filter((what) => typeof what === 'string' && what.startsWith('called')),
    ).toEqual(['called /pkg/main.thrice', 'called /pkg/main.twice']);
    const returns = ofContext.filter((what) => Array.isArray(what));
    expect(returns).toHaveLength(3);
    // A return says its own value, however it left the context: one of them left it waiting.
    expect(returns).toEqual([
      ['returned', int(15)],
      ['returned', int(14)],
      ['returned', int(2)],
    ]);
    expect(ofContext.at(-1)).toBe('saved');
    // It stands by the last return told.
    expect(contexts.get('a')).toMatchObject({ state: 'returned', returned: returns.at(-1)?.[1] });
    expect(starts.get('main')).toMatchObject({ state: 'returned', returned: int(31) });
  });
});

/** A context whose second call panics, after its first returned. */
const failingAgain = program(
  runtimeImport,
  'ista async fn twice(n: Int) -> Int: n * 2',
  'ista async fn fails(n: Int) -> Int: panic("no such order")',
  'live async fn main() -> Int:',
  '  const first = await runtime.once("a") twice(1)',
  '  first + await runtime.run("a") fails(5)',
);

describe('a call into a context that panics', () => {
  it('is called then failed, and the context stands by what it returned no more', async () => {
    const { startMain, ended } = testing(buildOf(failingAgain));
    await startMain();
    const { moments, contexts } = await ended();
    expect(told(moments, 'context:a')).toEqual([
      'began',
      ['returned', int(2)],
      'saved',
      'called /pkg/main.fails',
      'failed',
    ]);
    const stands = contexts.get('a');
    expect(stands).toMatchObject({ state: 'failed', error: { message: 'no such order' } });
    expect(stands?.returned).toBeUndefined();
  });
});

/** A context counting through more statements than a short record keeps, then giving the count. */
const counting = program(
  runtimeImport,
  'extern live async fn ask(question: String) -> Int',
  'ista async fn count(to: Int) -> Int:',
  '  let n = 0',
  '  while n < to:',
  '    n += 1',
  '  n',
  'live async fn main() -> Int:',
  '  const counted = await runtime.once("a") count(50)',
  '  counted + await ask("How many more?")',
);

describe('a return whose step the record dropped', () => {
  it('is told with its value all the same, which the commit says', async () => {
    const { startMain, until } = testing(buildOf(counting), { stepsKept: 4 });
    await startMain();
    const { moments, contexts, records } = await until('the context to be told saved', (viewed) =>
      viewed.moments.some(({ stream, what }) => stream === 'context:a' && what.kind === 'saved'),
    );
    expect(records.get('context:a')?.authorsFrom).toBeGreaterThan(0);
    expect(told(moments, 'context:a')).toEqual(['began', ['returned', int(50)], 'saved']);
    expect(contexts.get('a')).toMatchObject({ state: 'returned', returned: int(50) });
  });
});

/** A context whose job asks a person, awaited by `main`. */
const delegating = program(
  runtimeImport,
  'extern live async fn ask(question: String) -> Int',
  'ista async fn order() -> Int:',
  '  await runtime.delegate ask("How many?")',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
  'live async fn other() -> Int:',
  '  await ask("And you?")',
  'live async fn quick() -> Int: 7',
  'live async fn beside() -> Int: await runtime.once("k") order()',
);

/** Starts `other`, which waits on a person, and `quick`, which returns at once: their names. */
async function startedBeside({ done, until }: ReturnType<typeof sessionTest>) {
  await done({ kind: 'start', function: '/pkg/main.other()', arguments: '[]' });
  await done({ kind: 'start', function: '/pkg/main.quick()', arguments: '[]' });
  const { starts } = await until('the start beside to return', (viewed) =>
    [...viewed.starts.values()].some(({ state }) => state === 'returned'),
  );
  const named = (function_: string) =>
    [...starts.values()].find((start) => start.function === function_)?.name ?? '';
  return { other: named('/pkg/main.other()'), quick: named('/pkg/main.quick()') };
}

describe("a crash answered into a context's delegated job", () => {
  it("fails that context's stretch, answered by the crash", async () => {
    const { done, startMain, leftToPerson, ended } = testing(buildOf(delegating));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'crash', message: 'Gone.' } });
    const { moments, contexts, run } = await ended();
    expect(run?.end).toEqual({ how: 'crashed', call: 1 });
    expect(contexts.get('k')).toMatchObject({
      state: 'failed',
      error: { message: 'Gone.' },
      waits: [],
    });
    expect(told(moments, 'context:k').slice(-2)).toEqual(['answered', 'failed']);
    // In the order it happened: the context the crash came into, then the start that awaited it.
    const failed = moments.filter(({ what }) => what.kind === 'failed').map(({ stream }) => stream);
    expect(failed).toEqual(['context:k', 'start:main']);
    expect(told(moments, 'start:main').slice(-2)).toEqual(['answered', 'failed']);
    expect(moments.findLast(({ stream }) => stream === 'start:main')?.moment).toBe(
      moments.length - 1,
    );
    const ofContext = moments.filter(({ stream }) => stream === 'context:k');
    expect(ofContext.findLast(({ what }) => what.kind === 'answered')?.what).toMatchObject({
      on: { kind: 'job', call: 1 },
      outcome: { kind: 'crash', message: 'Gone.' },
    });
  });

  it('leaves a start beside it unsettled, and one that returned as it returned', async () => {
    const test = testing(buildOf(delegating));
    await test.startMain();
    await test.leftToPerson(1);
    const { other, quick } = await startedBeside(test);
    await test.leftToPerson(2);
    await test.done({ kind: 'answer', call: 1, outcome: { kind: 'crash', message: 'Gone.' } });
    const { moments, starts, contexts, calls } = await test.ended();
    expect(contexts.get('k')).toMatchObject({ state: 'failed' });
    // The live code the job ran in is `main`'s: the runtime says it failed.
    expect(starts.get('main')).toMatchObject({ state: 'failed' });
    // What the end left open stands on what it awaited.
    expect(starts.get(other)).toMatchObject({ state: 'unsettled', waits: [{ call: 2 }] });
    expect(told(moments, `start:${other}`).at(-1)).toBe('unsettled');
    expect(calls.get(2)).toMatchObject({ state: 'unanswered' });
    expect(starts.get(quick)).toMatchObject({ state: 'returned', returned: int(7) });
    expect(told(moments, `start:${quick}`)).toEqual(['began', ['returned', int(7)]]);
  });

  it('fails the context once, nothing told of it after, where another start awaits it too', async () => {
    const { done, startMain, leftToPerson, until, ended } = testing(buildOf(delegating));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'start', function: '/pkg/main.beside()', arguments: '[]' });
    await until('both starts to await the context', (viewed) =>
      viewed.moments.some(
        ({ stream, what }) =>
          stream !== 'start:main' && stream.startsWith('start:') && what.kind === 'awaited',
      ),
    );
    await done({ kind: 'answer', call: 1, outcome: { kind: 'crash', message: 'Gone.' } });
    const { moments, contexts } = await ended();
    expect(contexts.get('k')).toMatchObject({ state: 'failed', error: { message: 'Gone.' } });
    const ofContext = told(moments, 'context:k');
    expect(ofContext.slice(ofContext.indexOf('failed') - 1)).toEqual(['answered', 'failed']);
  });
});

describe("the lines a start runs for its context's job, while it awaits the context", () => {
  it('are owned by a stop of their own, told as they ran and never at its return', async () => {
    const { done, startMain, leftToPerson, until, ended } = testing(buildOf(delegating));
    await startMain();
    await leftToPerson(1);
    const asked = await until('what main ran to be told', ({ moments }) =>
      moments.some(({ stream, what }) => stream === 'start:main' && what.kind === 'ran'),
    );
    const ofMain = asked.moments.filter(({ stream }) => stream === 'start:main');
    expect(ofMain.map(({ what }) => what.kind)).toEqual(['began', 'awaited', 'ran']);
    const [, awaited, ran] = ofMain;
    // It stands as it stood, on the context, and what it ran since is the ran moment's.
    expect(ran?.stood).toEqual(awaited?.stood);
    expect(ran?.step).toBeGreaterThan(awaited?.step ?? Number.POSITIVE_INFINITY);
    const last = asked.records.get('start:main')?.last ?? -1;
    expect(ran?.step, 'every step it ran by then').toBe(last);
    expect(ownerOf(asked.moments, 'start:main', last)?.moment).toBe(ran?.moment);
    // Told before the answer and all that came of it, not with the return.
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '3' } });
    const over = await ended();
    const answered = over.moments.find(({ what }) => what.kind === 'answered');
    expect(ran?.moment).toBeLessThan(answered?.moment ?? -1);
    expect(told(over.moments, 'start:main').at(-1)).toEqual(['returned', int(3)]);
  });
});

describe('a start whose run is stopped with work open', () => {
  it('is unsettled, which ends its last stretch', async () => {
    const { done, startMain, leftToPerson, ended } = testing(buildOf(delegating));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'stop' });
    const { moments, starts, contexts } = await ended();
    const awaitsContext = { kind: 'instance', instance: 'k' };
    expect(starts.get('main')).toMatchObject({ state: 'unsettled', waits: [awaitsContext] });
    expect(told(moments, 'start:main').at(-1)).toBe('unsettled');
    // The context is the store's: it waits on, for a run that would serve it.
    expect(contexts.get('k')).toMatchObject({ state: 'waiting' });
  });

  it('ended where it awaited, as its context stands where it does: never at a line its job ran', async () => {
    const { done, startMain, leftToPerson, ended } = testing(buildOf(delegating));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'stop' });
    const { moments, starts } = await ended();
    const own = moments.filter(({ stream }) => stream === 'start:main');
    const awaited = own.findLast(({ what }) => what.kind === 'awaited');
    const end = own.at(-1);
    expect(awaited?.site?.function).toBe('/pkg/main.main');
    // On its wait's line, at the step of its moment before: what its job ran since is that one's.
    expect(end).toMatchObject({ site: awaited?.site, step: own.at(-2)?.step });
    expect(own.at(-2)?.what.kind).toBe('ran');
    expect(end?.stood).toEqual({ state: 'unsettled', waits: starts.get('main')?.waits });
    expect(end?.stood.waits).toEqual(awaited?.stood.waits);
  });

  it('started by hand in a context, awaits its job by the call that job made', async () => {
    const { done, leftToPerson, until } = testing(buildOf(delegating));
    await done({ kind: 'start', function: '/pkg/main.order()', arguments: '[]' });
    await leftToPerson(1);
    const { moments } = await until('its wait to be told', (viewed) =>
      viewed.moments.some(({ what }) => what.kind === 'awaited'),
    );
    const awaited = moments.find(({ what }) => what.kind === 'awaited');
    expect(awaited?.stood.waits).toMatchObject([{ kind: 'job', call: 1 }]);
  });

  it('leaves a start that returned before the stop as it returned', async () => {
    const test = testing(buildOf(delegating));
    await test.startMain();
    await test.leftToPerson(1);
    const { other, quick } = await startedBeside(test);
    await test.done({ kind: 'stop' });
    const { moments, starts } = await test.ended();
    expect(starts.get('main')).toMatchObject({ state: 'unsettled' });
    expect(starts.get(other)).toMatchObject({ state: 'unsettled' });
    expect(starts.get(quick)).toMatchObject({ state: 'returned', returned: int(7) });
    expect(told(moments, `start:${quick}`)).toEqual(['began', ['returned', int(7)]]);
  });
});

const hour = 3_600_000;

/** Two contexts, each asking a person once and noting every hour it has no answer. */
const reminding = program(
  runtimeImport,
  "from '/std/time' import * as time",
  'extern live async fn ask(question: String) -> Int',
  'extern live async fn note(text: String) -> Int',
  'ista async fn work(name: String) -> Int:',
  '  const reply = runtime.delegate ask(name)',
  '  while true:',
  '    const reminder = time.delay(1h)',
  '    await select:',
  '      case reply as n: return n',
  '      case reminder:',
  '        _ = await runtime.delegate note(name)',
  'live async fn main() -> Int:',
  '  const a = runtime.once("a") work("a")',
  '  const b = runtime.once("b") work("b")',
  '  await a + await b',
);
const lines = { delay: 8, select: 9 };

describe('a job run again, its first call let go', () => {
  it('asks its call anew where it then stood, after the first was let go', async () => {
    const { done, startMain, leftToPerson, until } = testing(buildOf(reminding));
    await startMain();
    await leftToPerson(2);
    await done({ kind: 'clock', move: { by: hour } });
    await until('both notes', (viewed) => viewed.calls.size === 4);
    await done({ kind: 'answer', call: 3, outcome: { kind: 'value', json: '0' } });
    await done({ kind: 'answer', call: 4, outcome: { kind: 'value', json: '0' } });
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '1' } });
    const { calls } = await until(
      'the second question asked anew',
      (viewed) => viewed.calls.size === 5,
    );
    const [first, anew] = [calls.get(2), calls.get(5)];
    expect(first).toMatchObject({ state: 'withdrawn', by: { context: 'b' } });
    expect(anew).toMatchObject({ state: 'open', by: { context: 'b' }, key: first?.key });
    expect(anew?.askedWhere.before).toBeGreaterThanOrEqual(
      first?.endedWhere?.before ?? Number.POSITIVE_INFINITY,
    );
  });
});

describe('a wait on a timer', () => {
  it('says where its timer was set, which is not where it waits', async () => {
    const { startMain, leftToPerson, until } = testing(buildOf(reminding));
    await startMain();
    await leftToPerson(2);
    const { contexts, moments } = await until('the waits to be told', (viewed) =>
      viewed.moments.some(({ stream, what }) => stream === 'context:a' && what.kind === 'awaited'),
    );
    const [timer] = contexts.get('a')?.waits ?? [];
    expect(timer).toMatchObject({ kind: 'timer', site: { line: lines.select } });
    expect(timer?.set?.site).toMatchObject({ line: lines.delay });
    const awaited = moments.find(
      ({ stream, what }) => stream === 'context:a' && what.kind === 'awaited',
    );
    expect(awaited?.stood.waits[0]).toEqual(timer);
  });
});
