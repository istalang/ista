/**
 * What a context's commit says of the calls into it (runtime `Commit.calls`), as its session
 * tells it (contracts.md §7): a call the program itself makes into a context, a return whose step
 * the record dropped, and what a run's end leaves open: a crash in a context's job, a start
 * stopped.
 */

import { afterEach, describe, expect, it } from 'vitest';
import type { EventOf } from '../../protocol/page-events.ts';
import { buildOf, program } from '../../testing/fixture.test-kit.ts';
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
  "from '/std/runtime' import * as runtime",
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

/** A context counting through more statements than a short record keeps, then giving the count. */
const counting = program(
  "from '/std/runtime' import * as runtime",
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
    expect(records.get('context:a')).toMatchObject({ dropped: true });
    expect(told(moments, 'context:a')).toEqual(['began', ['returned', int(50)], 'saved']);
    expect(contexts.get('a')).toMatchObject({ state: 'returned', returned: int(50) });
  });
});

/** A context whose job asks a person, awaited by `main`. */
const delegating = program(
  "from '/std/runtime' import * as runtime",
  'extern live async fn ask(question: String) -> Int',
  'ista async fn order() -> Int:',
  '  await runtime.delegate ask("How many?")',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
);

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
    expect(moments.findLast(({ what }) => what.kind === 'answered')?.what).toMatchObject({
      on: { kind: 'job', call: 1 },
      outcome: { kind: 'crash', message: 'Gone.' },
    });
  });
});

describe('a start whose run is stopped with work open', () => {
  it('is unsettled, which ends its last stretch', async () => {
    const { done, startMain, leftToPerson, ended } = testing(buildOf(delegating));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'stop' });
    const { moments, starts, contexts } = await ended();
    expect(starts.get('main')).toMatchObject({ state: 'unsettled', waits: [] });
    expect(told(moments, 'start:main').at(-1)).toBe('unsettled');
    // The context is the store's: it waits on, for a run that would serve it.
    expect(contexts.get('k')).toMatchObject({ state: 'waiting' });
  });
});
