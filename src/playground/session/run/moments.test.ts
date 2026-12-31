/**
 * The moments of a run (docs/arch/playground.md, The run): one history over every start and
 * context, each moment with its step and time, told once; how a context that returned, a
 * stretch that failed and a `select` read in it.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { timersOf } from '../../page/held/timers-due.ts';
import { type Awaited, callAwaited } from '../../protocol/awaited.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import { fixtureBuild } from '../../testing/fixture.test-kit.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { int } from '../record/statement-record.test-kit.ts';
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
function brief(moment: Moment): string {
  const awaited = on(moment)
    .map((each) => (each.kind === 'instance' ? each.instance : (callAwaited(each) ?? each.kind)))
    .join('+');
  return [moment.stream, moment.what.kind, ...(awaited === '' ? [] : [awaited])].join(' ');
}

function on({ what, stood }: Moment): readonly Awaited[] {
  if (what.kind === 'awaited') {
    return stood.waits;
  }
  return what.kind === 'answered' ? [what.on] : [];
}

const of = (moments: readonly Moment[], stream: string) =>
  moments.filter((moment) => moment.stream === stream);

const ends = new Set<Moment['what']['kind']>(['returned', 'failed', 'unsettled']);

/** The rules `now` breaks standing after `before` in its stream, each in a word. */
function brokenBy({ stream, step, what, stood }: Moment, before: Moment | undefined): string[] {
  const isStart = stream.startsWith('start:');
  const after = before?.what.kind;
  const rules: readonly (readonly [string, boolean])[] = [
    ['begins first', (before === undefined) === (what.kind === 'began')],
    ['steps never go back', before?.step === undefined || (step ?? -1) >= before.step],
    [
      'an answer and a call stand where the moment before did',
      (what.kind !== 'answered' && what.kind !== 'called') || step === before?.step,
    ],
    ['awaits something', what.kind !== 'awaited' || stood.waits.length > 0],
    ['a context alone saves', what.kind !== 'saved' || !isStart],
    [
      'a save follows a wait or a return',
      what.kind !== 'saved' || after === 'awaited' || after === 'returned',
    ],
    ["nothing follows a start's end", !(isStart && after !== undefined && ends.has(after))],
  ];
  return rules.filter(([, holds]) => !holds).map(([rule]) => rule);
}

/**
 * What `moments` break of the rules that hold of any run's, whatever ran (contracts.md §7.1):
 * numbered by one from 0, in the order of the clock, and each stream's own order (`brokenBy`).
 */
function flaws(moments: readonly Moment[]): string[] {
  const last = new Map<string, Moment>();
  return moments.flatMap((now, index) => {
    const before = last.get(now.stream);
    last.set(now.stream, now);
    const broken = [
      ...(now.moment === index ? [] : ['numbered by one']),
      ...(now.at >= (moments[index - 1]?.at ?? now.at) ? [] : ['in the order of the clock']),
      ...brokenBy(now, before),
    ];
    return broken.map((rule) => `moment ${now.moment}, ${brief(now)}: ${rule}`);
  });
}

/** Two contexts, one after the other, each waiting an hour. */
const twoContexts = program(
  runtimeImport,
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
      what: { kind: 'returned' },
      stood: { returned: { kind: 'int', text: '6' } },
      site: { line: 9 },
    });
    expect(of(moments, 'context:a')[1]).toMatchObject({ site: { line: 4 } });
  });

  it('tell a context whose call returned as returned, with its value, while the run goes on', async () => {
    const { done, startMain, until, contextIs } = testing(buildOf(twoContexts));
    await done({ kind: 'pause' });
    await startMain();
    await until('the first timer to wait', (viewed) => timersOf(viewed, false).length === 1);
    await done({ kind: 'step' });
    const { contexts, starts } = await contextIs('b', 'waiting');
    expect(contexts.get('a')).toMatchObject({
      state: 'returned',
      returned: { kind: 'int', text: '2' },
      waits: [],
    });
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

  it('keep their order in every stream, a context spawned by another among them', async () => {
    const { startMain, ended } = testing(fixtureBuild());
    await startMain();
    const { moments } = await ended();
    expect(new Set(moments.map(({ stream }) => stream))).toEqual(
      new Set(['start:main', 'context:welcome', 'context:welcome/1']),
    );
    expect(flaws(moments)).toEqual([]);
    // The spawned one goes on after `main` returned, an hour later, in the same one order.
    const mainOver = moments.findIndex(
      ({ stream, what }) => stream === 'start:main' && what.kind === 'returned',
    );
    expect(
      moments.slice(mainOver + 1).map(({ stream, at }) => [stream, (at - startedAt) / hour]),
    ).toEqual(Array.from({ length: 6 }, () => ['context:welcome/1', 1]));
  });

  it('begin again from the first on a clean start', async () => {
    const { startMain, ended, until } = testing(buildOf(twoContexts));
    await startMain();
    const first = await ended();
    await startMain();
    const second = await until(
      'the next run to end',
      ({ run }) => run?.life === 'ended' && run.run !== first.run?.run,
    );
    expect(second.moments.map(brief)).toEqual(first.moments.map(brief));
    expect(flaws(second.moments)).toEqual([]);
  });
});

/** A context that panics once its timer fired, which fails `main`. */
const failing = program(
  runtimeImport,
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
    expect(of(moments, 'context:bad').at(-1)?.stood.error?.message).toBe('no such order');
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
  runtimeImport,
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
    const due = await until('it due', (viewed) => timersOf(viewed, false)[0]?.stands === 'due');
    expect(due.next?.step).toEqual({ kind: 'answer', call: 1 });
    await done({ kind: 'step' });
    const told = await leftToPerson(2);
    const awaiting = await until(
      'the choice to await its telling',
      (viewed) => of(viewed.moments, 'context:choice').length === 6,
    );
    const { moments, next } = awaiting;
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
    expect(timersOf(awaiting, false)).toEqual([]);
    expect(next?.step).toBeUndefined();
    expect(told.contexts.get('choice')?.waits).toMatchObject([{ kind: 'job', call: 2 }]);
  });
});

/** A context whose call returns at once, and a question that holds the run open. */
const resting = program(
  runtimeImport,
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
      what: { kind: 'called', function: '/pkg/main.twice' },
      step: of(moments, 'context:a')[1]?.step,
    });
    expect(contexts.get('a')).toMatchObject({ state: 'returned', returned: { text: '10' } });
    expect(flaws(moments)).toEqual([]);
    // A save with no wait has its commit's line all the same.
    for (const saved of of(moments, 'context:a').filter(({ what }) => what.kind === 'saved')) {
      expect(saved.what).toEqual({ kind: 'saved' });
      expect(saved.site?.line).toBeGreaterThan(0);
    }
  });
});

/** A context waiting an hour, which a call can come into meanwhile. */
const calledWhileWaiting = program(
  runtimeImport,
  "from '/std/time' import * as time",
  'ista async fn twice(n: Int) -> Int: n * 2',
  'ista async fn work(n: Int) -> Int:',
  '  await time.delay(1h)',
  '  n',
  'live async fn main() -> Int:',
  '  await runtime.once("a") work(1)',
);

describe('a call into a context that waits', () => {
  it('is a called moment that returned and saved, the wait standing on', async () => {
    const { done, startMain, until, ended } = testing(buildOf(calledWhileWaiting));
    await done({ kind: 'pause' });
    await startMain();
    await until('the timer to wait', (viewed) => timersOf(viewed, false).length === 1);
    const answer = await done({
      kind: 'call',
      context: 'a',
      function: '/pkg/main.twice(Int)',
      arguments: '[5]',
    });
    expect(answer).toEqual({ json: '10' });
    const { moments, contexts } = await until(
      'the call to be told saved',
      (viewed) =>
        of(viewed.moments, 'context:a').at(-1)?.what.kind === 'saved' &&
        of(viewed.moments, 'context:a').length > 3,
    );
    expect(contexts.get('a')).toMatchObject({ state: 'waiting', waits: [{ kind: 'timer' }] });
    expect(of(moments, 'context:a').map(brief)).toEqual([
      'context:a began',
      'context:a awaited timer',
      'context:a saved',
      'context:a called',
      'context:a returned',
      'context:a saved',
    ]);
    expect(of(moments, 'context:a')[3]?.what).toEqual({
      kind: 'called',
      function: '/pkg/main.twice',
    });
    expect(of(moments, 'context:a')[4]?.what).toEqual({ kind: 'returned', value: int(10) });
    expect(of(moments, 'context:a')[4]?.stood.state).toBe('waiting');
    // The wait it stood on is answered after, and its first call returns its own value.
    await done({ kind: 'play' });
    const over = await ended();
    expect(flaws(over.moments)).toEqual([]);
    expect(of(over.moments, 'context:a').slice(6).map(brief)).toEqual([
      'context:a answered timer',
      'context:a returned',
      'context:a saved',
    ]);
    expect(over.starts.get('main')).toMatchObject({ state: 'returned', returned: int(1) });
  });
});
