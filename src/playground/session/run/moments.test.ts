/**
 * The moments of a run (docs/arch/playground.md, The run): one history over every start and
 * context, each moment with its step and time, told once; how a context that returned, a
 * stretch that failed and a `select` read in it.
 */

import { afterEach, describe, expect, it } from 'vitest';
import type { Awaited } from '../../protocol/awaited.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import { buildOf, program } from '../../testing/fixture.test-kit.ts';
import { sessionTest, startedAt } from '../session.test-kit.ts';

type Moment = EventOf<'moment'>;

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

const hour = 3_600_000;

/** A moment in brief: whose it is, what happened, and what it awaited or was answered by. */
function brief({ stream, what }: Moment): string {
  const awaited = on(what)
    .map(({ kind, instance, call }) => instance ?? call ?? kind)
    .join('+');
  return [stream, what.kind, ...(awaited === '' ? [] : [awaited])].join(' ');
}

function on(what: Moment['what']): readonly Awaited[] {
  if (what.kind === 'awaited') {
    return what.on;
  }
  return what.kind === 'answered' ? [what.on] : [];
}

const of = (moments: readonly Moment[], stream: string) =>
  moments.filter((moment) => moment.stream === stream);

/** Two contexts, one after the other, each waiting an hour. */
const twoContexts = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'ista async fn work(n: Int) -> Int:',
  '  await time.delay(1h)',
  '  n * 2',
  'live async fn main() -> Int:',
  '  const first = await runtime.once("a") work(1)',
  '  const second = await runtime.once("b") work(2)',
  '  first + second',
);

describe('the moments of a run', () => {
  it('are one history over every stream, each with its step and its time', async () => {
    const { startMain, ended } = testing(buildOf(twoContexts));
    await startMain();
    const { moments } = await ended();
    expect(moments.map(brief)).toEqual([
      'start:main began',
      'start:main awaited a',
      'context:a began',
      'context:a awaited timer',
      'context:a saved',
      'context:a answered timer',
      'context:a returned',
      'context:a saved',
      'start:main answered a',
      'start:main awaited b',
      'context:b began',
      'context:b awaited timer',
      'context:b saved',
      'context:b answered timer',
      'context:b returned',
      'context:b saved',
      'start:main answered b',
      'start:main returned',
    ]);
    expect(moments.map(({ moment }) => moment)).toEqual(moments.map((_, index) => index));
    // The clock stood until each timer was jumped to: a moment's time is of when it happened.
    expect(moments.map(({ at }) => (at - startedAt) / hour)).toEqual([
      ...Array.from({ length: 5 }, () => 0),
      ...Array.from({ length: 8 }, () => 1),
      ...Array.from({ length: 5 }, () => 2),
    ]);
    for (const stream of ['start:main', 'context:a', 'context:b']) {
      const [began, awaited, ...rest] = of(moments, stream);
      const answered = rest.find(({ what }) => what.kind === 'answered');
      const returned = rest.find(({ what }) => what.kind === 'returned');
      // It began before anything was recorded; an answer stands where the wait it ends did, and
      // the stretch it begins ends further on.
      expect(began?.step).toBeUndefined();
      expect(answered?.step).toBe(awaited?.step);
      expect(returned?.step).toBeGreaterThan(answered?.step ?? Number.NaN);
    }
    expect(moments.at(-1)).toMatchObject({
      what: { kind: 'returned', value: { kind: 'int', text: '6' } },
      site: { line: 9 },
    });
    expect(of(moments, 'context:a')[1]).toMatchObject({ site: { line: 4 } });
  });

  it('tell a context whose call returned as returned, with its value, while the run goes on', async () => {
    const { done, startMain, until, contextIs } = testing(buildOf(twoContexts));
    await done({ kind: 'pause' });
    await startMain();
    await until('the first timer to wait', ({ timers }) => timers.length === 1);
    await done({ kind: 'step' });
    const { contexts, starts } = await contextIs('b', 'waiting');
    expect(contexts.get('a')).toMatchObject({
      state: 'returned',
      returned: { kind: 'int', text: '2' },
      waits: [],
    });
    expect(contexts.get('a')?.result).toBeUndefined();
    expect(starts.get('main')).toMatchObject({ state: 'waiting', waits: [{ instance: 'b' }] });
  });

  it('are all told again to a page that comes later', async () => {
    const { startMain, ended, session } = testing(buildOf(twoContexts));
    await startMain();
    const { moments } = await ended();
    const heard: Moment[] = [];
    session.listen(undefined, (event) => {
      if (event.kind === 'moment') {
        heard.push(event);
      }
    })();
    expect(heard.map(({ moment }) => moment)).toEqual(moments.map(({ moment }) => moment));
  });
});

/** A context that panics once its timer fired, which fails `main`. */
const failing = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'ista async fn fails(n: Int) -> Int:',
  '  await time.delay(1h)',
  '  panic("no such order")',
  'live async fn main() -> Int:',
  '  await runtime.once("bad") fails(1)',
);

describe('a stretch that failed', () => {
  it('is a failed moment, never a save', async () => {
    const { startMain, ended } = testing(buildOf(failing));
    await startMain();
    const { moments, contexts, run } = await ended();
    expect(run?.end).toMatchObject({ how: 'panicked' });
    expect(contexts.get('bad')).toMatchObject({ state: 'failed' });
    expect(of(moments, 'context:bad').map(brief)).toEqual([
      'context:bad began',
      'context:bad awaited timer',
      'context:bad saved',
      'context:bad answered timer',
      'context:bad failed',
    ]);
    expect(of(moments, 'context:bad').at(-1)?.what).toMatchObject({ message: 'no such order' });
    expect(of(moments, 'start:main').map(brief)).toEqual([
      'start:main began',
      'start:main awaited bad',
      'start:main answered bad',
      'start:main failed',
    ]);
  });
});

/** A context choosing between a person's answer and an hour, then telling of it. */
const choosing = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'extern live async fn ask(question: String) -> Int',
  'extern live async fn tell(text: String) -> Int',
  'ista async fn decide() -> String:',
  '  const reminder = time.delay(1h)',
  '  const answer = runtime.delegate ask("How many?")',
  '  const chosen = await select:',
  '    case answer as count: `answered ${count}`',
  '    case reminder: "late"',
  '  _ = await runtime.delegate tell(chosen)',
  '  chosen',
  'live async fn main() -> String:',
  '  await runtime.once("choice") decide()',
);

describe('a select', () => {
  it('stops once, awaiting all it chooses between, and is answered by the one that passed', async () => {
    const { done, startMain, leftToPerson, until } = testing(buildOf(choosing));
    await done({ kind: 'pause' });
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '3' } });
    await done({ kind: 'clock', move: { by: 2 * hour } });
    const due = await until(
      'the timer to be held, due',
      (viewed) => viewed.timers[0]?.due === true,
    );
    expect(due.next?.step).toEqual({ kind: 'answer', call: 1 });
    await done({ kind: 'step' });
    const told = await leftToPerson(2);
    const { moments, timers, next } = await until(
      'the choice to await its telling',
      (viewed) => of(viewed.moments, 'context:choice').length === 6,
    );
    expect(of(moments, 'context:choice').map(brief)).toEqual([
      'context:choice began',
      'context:choice awaited timer+1',
      'context:choice saved',
      'context:choice answered 1',
      'context:choice awaited 2',
      'context:choice saved',
    ]);
    expect(of(moments, 'context:choice').at(-1)?.what).toMatchObject({
      awaited: { kind: 'job', call: 1 },
      outcome: { kind: 'value', json: '3' },
    });
    // The hour lost the choice: nothing awaits it, so it is no timer to step to.
    expect(timers).toEqual([]);
    expect(next?.step).toBeUndefined();
    expect(told.contexts.get('choice')?.waits).toMatchObject([{ kind: 'job', call: 2 }]);
  });
});

/** A context whose call returns at once, and a question that holds the run open. */
const resting = program(
  "from '/std/runtime' import * as runtime",
  'extern live async fn ask(question: String) -> Int',
  'ista async fn twice(n: Int) -> Int: n * 2',
  'live async fn main() -> Int:',
  '  const first = await runtime.once("a") twice(1)',
  '  first + await ask("How many?")',
);

describe('a call into a context at rest', () => {
  it('is a called moment, and what it returned stands in place of the last', async () => {
    const { done, startMain, leftToPerson, until } = testing(buildOf(resting));
    await startMain();
    const before = await leftToPerson(1);
    expect(before.contexts.get('a')).toMatchObject({ state: 'returned', returned: { text: '2' } });
    const answer = await done({
      kind: 'call',
      context: 'a',
      function: '/pkg/main.twice(Int)',
      arguments: '[5]',
    });
    expect(answer).toEqual({ json: '10' });
    const { moments, contexts } = await until(
      'the call to be told returned',
      (viewed) => of(viewed.moments, 'context:a').length === 6,
    );
    expect(of(moments, 'context:a').map(brief)).toEqual([
      'context:a began',
      'context:a returned',
      'context:a saved',
      'context:a called',
      'context:a returned',
      'context:a saved',
    ]);
    expect(of(moments, 'context:a')[3]).toMatchObject({
      what: { kind: 'called', function: '/pkg/main.twice(Int)' },
      step: of(moments, 'context:a')[1]?.step,
    });
    expect(contexts.get('a')).toMatchObject({ state: 'returned', returned: { text: '10' } });
  });
});
