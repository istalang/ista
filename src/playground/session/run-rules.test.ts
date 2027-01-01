/**
 * Rules of a run and its pace that hold whatever the program (docs/arch/playground.md, The run,
 * Pacing), each driven as a page drives a session: what a clean start keeps
 * and resets, a step taken while playing, the order held answers pass in, a stand-in holding the
 * clock, a context that panics, a call the program let go of, and what a bad command leaves alone.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { timersOf } from '../page/held/timers-due.ts';
import { callAwaited } from '../protocol/awaited.ts';
import { fixtureBuild, writtenHost } from '../testing/fixture.test-kit.ts';
import { buildOf, program } from '../testing/program-build.test-kit.ts';
import { int } from './record/statement-record.test-kit.ts';
import { savedBy, sessionTest, startedAt } from './session.test-kit.ts';

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

const value = (json: string) => ({ kind: 'value', json }) as const;

/** Two questions nobody implements, asked together, and a timer beside them. */
const twoQuestions = program(
  "from '/std/time' import * as time",
  'extern live async fn ask(question: String) -> Int',
  'live async fn main() -> Int:',
  '  const first = ask("first")',
  '  const second = ask("second")',
  '  await time.delay(1s)',
  '  (await first) * 10 + await second',
);

describe('a clean start', () => {
  it('sets the clock back to the real time, and keeps the pace', async () => {
    const { done, startMain, leftToPerson, until } = testing(buildOf(twoQuestions));
    await startMain();
    await leftToPerson(2);
    await done({ kind: 'pause' });
    await done({ kind: 'clock', move: { by: 60_000 } });
    const moved = await until('the clock to move', ({ clock }) => clock === startedAt + 60_000);
    await startMain();
    const clean = await until('a new run', ({ run }) => run?.run === (moved.run?.run ?? 0) + 1);
    expect(clean.clock).toBe(startedAt);
    expect(clean.run?.paused).toBe(true);
    expect(timersOf(clean, 'atOnce')).toEqual([]);
    expect(clean.calls.size).toBe(0);
  });
});

describe('a step taken while playing', () => {
  it('pauses first, and lets exactly one through', async () => {
    const { done, startMain, leftToPerson, until, view } = testing(buildOf(twoQuestions));
    await startMain();
    await leftToPerson(2);
    await until('the timer to wait', (viewed) => timersOf(viewed, 'atOnce').length === 1);
    expect(view.get().run?.paused).toBe(false);
    await done({ kind: 'step' });
    const stepped = await until(
      'the timer to fire',
      (viewed) => timersOf(viewed, 'atOnce').length === 0,
    );
    expect(stepped.run?.paused).toBe(true);
    expect(stepped.clock).toBe(startedAt + 1000);
    // Paused: an answer given now is held, and passes only at the next step.
    await done({ kind: 'answer', call: 1, outcome: value('4') });
    expect(view.get().calls.get(1)).toMatchObject({ state: 'held', answerer: { kind: 'person' } });
  });
});

describe('answers given while paused', () => {
  it('are held in the order given, and pass one at a step in that order', async () => {
    const { done, startMain, leftToPerson, callIs, until, ended, view } = testing(
      buildOf(twoQuestions),
    );
    await done({ kind: 'pause' });
    await startMain();
    await leftToPerson(2);
    await done({ kind: 'answer', call: 2, outcome: value('2') });
    await done({ kind: 'answer', call: 1, outcome: value('4') });
    expect(view.get().next).toMatchObject({ step: { kind: 'answer', call: 2 }, held: [2, 1] });
    await done({ kind: 'step' });
    await callIs(2, 'done');
    const first = await until('the other answer to be next', ({ next }) => next?.held[0] === 1);
    expect(first.calls.get(1)?.state).toBe('held');
    expect(first.next).toMatchObject({ step: { kind: 'answer', call: 1 }, held: [1] });
    await done({ kind: 'step' });
    await callIs(1, 'done');
    await done({ kind: 'play' });
    expect((await ended()).starts.get('main')?.returned).toEqual(int(42));
  });
});

describe('a stand-in that says something of its own waits for the person', () => {
  it('holds the clock while playing, no call open, until it says so no more', async () => {
    const waiting = writtenHost(
      '/pkg/host/waiting.ts',
      [
        'export default {};',
        'export const playground = {',
        "  id: 'waiting',",
        '  connect: (base) => base.commands((open) => base.needsPerson(open)),',
        '};',
      ].join('\n'),
    );
    const timed = program(
      "from '/std/time' import * as time",
      'live async fn main() -> Int:',
      '  await time.delay(1s)',
      '  1',
    );
    const { done, startMain, until, ended } = testing(buildOf(timed, [waiting]));
    await until('the stand-in to load', ({ standIns }) => standIns.has('waiting'));
    await done({ kind: 'standIn', id: 'waiting', command: true });
    await until(
      'it to need the person',
      ({ standIns }) => standIns.get('waiting')?.needsPerson === true,
    );
    await startMain();
    const held = await until(
      'the timer to wait',
      (viewed) => timersOf(viewed, 'atOnce').length === 1,
    );
    expect(held.clock).toBe(startedAt);
    expect(held.run).toMatchObject({ life: 'live', paused: false });
    await done({ kind: 'standIn', id: 'waiting', command: false });
    const { clock, starts } = await ended();
    expect(clock).toBe(startedAt + 1000);
    expect(starts.get('main')?.returned).toEqual(int(1));
  });
});

describe('a context that panics', () => {
  const failing = [
    runtimeImport,
    'extern live async fn ask(question: String) -> Int',
    'ista async fn failing() -> Int:',
    '  panic("broken")',
  ];

  it('is failed with its error, and the run goes on where main neither awaits nor holds it', async () => {
    const apart = program(
      ...failing,
      'ista async fn parent() -> Int:',
      '  _ = spawn failing()',
      '  1',
      'live async fn main() -> Int:',
      '  const one = await runtime.once("parent") parent()',
      '  one + await ask("Still here?")',
    );
    const { done, startMain, leftToPerson, until, ended } = testing(buildOf(apart));
    await startMain();
    await leftToPerson(1);
    const { contexts, run } = await until('the child to fail', (viewed) =>
      [...viewed.contexts.values()].some(({ state }) => state === 'failed'),
    );
    const failed = [...contexts.values()].find(({ state }) => state === 'failed');
    expect(failed).toMatchObject({ parent: { context: 'parent' }, error: { message: 'broken' } });
    expect(run?.life).toBe('live');
    await done({ kind: 'answer', call: 1, outcome: value('2') });
    const over = await ended();
    expect(over.run?.end).toEqual({ how: 'finished' });
    expect(over.starts.get('main')?.returned).toEqual(int(3));
  });

  it('fails once where it was isolated, though its panic and its termination each commit', async () => {
    const guarded = program(
      runtimeImport,
      'ista async fn failing() -> Int:',
      '  panic("broken")',
      'ista async fn guarded() -> Bool:',
      '  match await runtime.isolate(fn(): failing()):',
      '    case Err(_): true',
      '    case _: false',
      'live async fn main() -> Bool: await runtime.once("guard") guarded()',
    );
    const { startMain, ended } = testing(buildOf(guarded));
    await startMain();
    const { run, contexts, moments, starts } = await ended();
    expect(run?.end).toEqual({ how: 'finished' });
    expect(starts.get('main')?.returned).toBe(true);
    const child = [...contexts.values()].find(({ name }) => name !== 'guard');
    expect(child).toMatchObject({ state: 'failed', error: { message: 'broken' } });
    const its = moments.filter(({ stream }) => stream === `context:${child?.name}`);
    expect(its.map(({ what }) => what.kind)).toEqual(['began', 'failed']);
  });

  it('panics main with it where main awaits it, which ends the run', async () => {
    const awaited = program(
      ...failing,
      'live async fn main() -> Int: await runtime.once("bad") failing()',
    );
    const { startMain, ended } = testing(buildOf(awaited));
    await startMain();
    const { run, contexts, starts } = await ended();
    expect(run?.end).toMatchObject({ how: 'panicked', by: { start: 'main' } });
    expect(contexts.get('bad')).toMatchObject({ state: 'failed', error: { message: 'broken' } });
    expect(starts.get('main')?.state).toBe('failed');
  });
});

describe('a call the program let go of', () => {
  it("is withdrawn, the person's as it was left, and no longer holds the run open", async () => {
    const racing = program(
      "from '/std/time' import * as time",
      'extern live async fn ask(question: String) -> Int',
      'live async fn main() -> Int:',
      '  await select:',
      '    case ask("How many?") as given:',
      '      given',
      '    case time.delay(1s):',
      '      0',
    );
    const { done, send, startMain, leftToPerson, ended } = testing(buildOf(racing));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'clock', move: { by: 1000 } });
    const { calls, starts, run } = await ended();
    // Left for the person until then: a page looking back at an earlier place asks them there.
    expect(calls.get(1)).toMatchObject({ state: 'withdrawn', toAnswer: true });
    expect(starts.get('main')?.returned).toEqual(int(0));
    expect(run?.end).toEqual({ how: 'finished' });
    const late = await send({ kind: 'answer', call: 1, outcome: value('1') });
    expect(late).toMatchObject({ kind: 'refused' });
  });
});

describe('a call answered with a crash', () => {
  it('ends the run, the contexts keeping their last save', async () => {
    const { done, startMain, leftToPerson, until, ended } = testing(fixtureBuild());
    await until('the mail to load', ({ standIns }) => standIns.has('mail'));
    await done({ kind: 'standIn', id: 'mail', command: { kind: 'hold', next: true } });
    await startMain();
    const before = await leftToPerson(1);
    expect(before.starts.get('main')?.waits).toMatchObject([{ kind: 'instance' }]);
    const waits = await until(
      'the welcome to wait on its call',
      ({ contexts }) => contexts.get('welcome')?.waits.map(callAwaited)[0] === 1,
    );
    // The wait belongs to the panel of the module that implements the call.
    expect(waits.contexts.get('welcome')?.waits).toMatchObject([{ call: 1, standIn: 'mail' }]);
    const saves = savedBy(waits).length;
    await done({ kind: 'answer', call: 1, outcome: { kind: 'crash', message: 'Down.' } });
    const over = await ended();
    expect(over.run?.end).toEqual({ how: 'crashed', call: 1 });
    expect(over.contexts.get('welcome/1')).toMatchObject({ state: 'waiting' });
    expect(savedBy(over).length).toBeGreaterThanOrEqual(saves);
  });
});

describe('a command that names another session', () => {
  it('is answered so, and does nothing', async () => {
    const { session, startMain, leftToPerson, view } = testing(buildOf(twoQuestions));
    await startMain();
    await leftToPerson(1);
    expect(await session.send('another', { kind: 'stop' })).toEqual({ kind: 'wrongSession' });
    expect(view.get().run?.life).toBe('live');
  });
});

describe('a command its session cannot do as it is written', () => {
  // A command reaches a session from outside its process too, where no type holds its shape.
  it('is refused with what went wrong, whichever transport carried it, and does nothing', async () => {
    const { session, startMain, leftToPerson, view } = testing(buildOf(twoQuestions));
    await startMain();
    await leftToPerson(1);
    const answer = await session.send(session.id, { kind: 'clock' } as never);
    expect(answer).toMatchObject({ kind: 'refused', why: expect.stringContaining('timer') });
    expect(view.get().run?.life).toBe('live');
  });
});

/** A context taking a number by a call into it, a question, and a start taking a number. */
const taking = program(
  "from '/std/inbox' import Inbox",
  runtimeImport,
  'extern live async fn ask(question: String) -> Int',
  'ista const _numbers = Inbox.create<Int>()',
  'ista fn give(number: Int) -> Int:',
  '  _numbers.send(number)',
  '  number',
  'ista async fn taking() -> Int: await _numbers.receive()',
  'live async fn main() -> Int:',
  '  const taken = runtime.once("taker") taking()',
  '  const asked = await ask("How many?")',
  '  asked + await taken',
  'live async fn other(number: Int) -> Int: number',
);
const other = '/pkg/main.other(Int)';
const give = '/pkg/main.give(Int)';

describe('a start or a call a page asks with what the program cannot take', () => {
  it.each([
    ['arguments of the wrong type', { kind: 'start', function: other, arguments: '["many"]' }],
    ['too few arguments', { kind: 'start', function: other, arguments: '[]' }],
    ['arguments that are no JSON', { kind: 'start', function: other, arguments: '[' }],
    [
      'a call whose arguments are no JSON',
      { kind: 'call', context: 'taker', function: give, arguments: '[' },
    ],
    [
      'a call whose arguments are of the wrong type',
      { kind: 'call', context: 'taker', function: give, arguments: '["many"]' },
    ],
  ] as const)('leaves the run that lives as it is: %s', async (_, command) => {
    const { done, send, startMain, leftToPerson, contextIs, ended, view } = testing(
      buildOf(taking),
    );
    await startMain();
    await leftToPerson(1);
    await contextIs('taker', 'waiting');
    await send(command);
    // Whatever was said of the bad one, the run it joined is still the person's to go on with.
    await done({ kind: 'call', context: 'taker', function: give, arguments: '[2]' });
    expect(view.get().run).toMatchObject({ life: 'live' });
    await done({ kind: 'answer', call: 1, outcome: value('40') });
    const over = await ended();
    expect(over.run?.end).toEqual({ how: 'finished' });
    expect(over.starts.get('main')?.returned).toEqual(int(42));
  });
});

describe("a start or a call a stand-in's host half asks with what the program cannot take", () => {
  /** A stand-in doing what a command says through its base's `app`. */
  const asking = () =>
    writtenHost(
      '/pkg/host/asking.ts',
      [
        'export default {};',
        'export const playground = {',
        "  id: 'asking',",
        '  connect: (base) => base.commands((command) =>',
        "    command.kind === 'start'",
        '      ? base.app.start(command.function, command.arguments)',
        '      : base.app.call(command.context, command.function, command.arguments)),',
        '};',
      ].join('\n'),
    );

  it.each([
    ['a start', { kind: 'start', function: other, arguments: ['many'] }],
    ['a call', { kind: 'call', context: 'taker', function: give, arguments: ['many'] }],
  ] as const)('leaves the run that lives as it is: %s', async (_, command) => {
    const { done, send, startMain, leftToPerson, contextIs, until, ended, view } = testing(
      buildOf(taking, [asking()]),
    );
    await until('the stand-in to load', ({ standIns }) => standIns.has('asking'));
    await startMain();
    await leftToPerson(1);
    await contextIs('taker', 'waiting');
    await send({ kind: 'standIn', id: 'asking', command });
    await done({ kind: 'call', context: 'taker', function: give, arguments: '[2]' });
    expect(view.get().run).toMatchObject({ life: 'live' });
    await done({ kind: 'answer', call: 1, outcome: value('40') });
    const over = await ended();
    expect(over.run?.end).toEqual({ how: 'finished' });
    expect(over.starts.get('main')?.returned).toEqual(int(42));
  });
});

describe("a stand-in's base", () => {
  it("gives its host half the build's interface", async () => {
    const reading = writtenHost(
      '/pkg/host/reading.ts',
      [
        'export default {};',
        'export const playground = {',
        "  id: 'reading',",
        '  connect: (base) => base.publish({',
        '    starts: base.manifest.starts.map(({ key }) => key),',
        '    externs: base.manifest.externs.map(({ key }) => key),',
        '  }),',
        '};',
      ].join('\n'),
    );
    const { until } = testing(buildOf(twoQuestions, [reading]));
    const { standIns } = await until(
      'it to publish',
      (viewed) => viewed.standIns.get('reading')?.state !== undefined,
    );
    expect(standIns.get('reading')?.state).toEqual({
      starts: ['/pkg/main.main()'],
      externs: ['/pkg/main.ask(String)'],
    });
  });
});
