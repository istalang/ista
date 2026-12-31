/**
 * Execution control (docs/arch/playground.md, Pacing): paused, exactly one answer or one
 * run's timers of one instant passes at each step; playing, everything passes until something
 * waits for the person; and the clock moved by hand fires what it passes in order, or holds it due.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { callAwaited } from '../../history/person-awaited.ts';
import { buildOf, fixtureBuild, program, writtenHost } from '../../testing/fixture.test-kit.ts';
import { int } from '../record/statement-record.test-kit.ts';
import { sessionTest, startedAt } from '../session.test-kit.ts';

/** Two timers logging as they fire, and a question nobody answers, which holds the clock. */
const timing = program(
  "from '/std/log' import * as log",
  "from '/std/time' import * as time",
  'extern live async fn ask(question: String) -> Int',
  'live async fn noting(text: String, after: time.Duration):',
  '  await time.delay(after)',
  '  log.info(text)',
  'live async fn main() -> Int:',
  '  const long = noting("long", 5s)',
  '  const short = noting("short", 1s)',
  '  const answer = await ask("How many?")',
  '  await short',
  '  await long',
  '  answer',
);

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

const logged = ({ logs }: { readonly logs: readonly { text: string; at: number }[] }) =>
  logs.map(({ text, at }) => [text, at - startedAt]);

/** A timer made as the clock started, by the statement at `line` of the fixture's `function_`. */
const madeAt = (function_: string, line: number) => ({
  at: startedAt,
  site: expect.objectContaining({ function: `/pkg/main.${function_}`, line }),
});

describe('a paused run', () => {
  it('lets one answer or one timer through at each step, the next one told before it', async () => {
    const { done, startMain, until, callIs, startIs, contextIs } = testing(fixtureBuild());
    await done({ kind: 'pause' });
    await startMain();
    // The mail answered at once; its answer is held, and is what a step lets through.
    const held = await until('the answer to be held', ({ next }) => next?.step?.kind === 'answer');
    expect(held.next).toMatchObject({ step: { kind: 'answer', call: 1 }, held: [1] });
    expect(held.calls.get(1)).toMatchObject({ state: 'held', outcome: { kind: 'value' } });
    expect(held.starts.get('main')?.state).toBe('waiting');
    await done({ kind: 'step' });
    await callIs(1, 'done');
    // Nothing is held now: the next step is the reminder's timer, an hour ahead.
    await startIs('main', 'returned');
    const timed = await until('the timer to be next', ({ next }) => next?.step?.kind === 'timer');
    const hour = startedAt + 3_600_000;
    expect(timed.next?.step).toEqual({
      kind: 'timer',
      timer: { of: { context: 'welcome/1' }, at: hour },
    });
    expect(timed.clock).toBe(startedAt);
    expect(timed.calls.size).toBe(2);
    await done({ kind: 'step' });
    // The step moved the clock to the timer and fired it: the reminder's mail is the next held.
    const reminded = await until(
      'the reminder to be held',
      ({ next }) => next?.held.includes(3) === true,
    );
    expect(reminded.clock).toBe(hour);
    expect(reminded.contexts.get('welcome/1')?.state).toBe('waiting');
    await done({ kind: 'step' });
    await contextIs('welcome/1', 'returned');
  });

  it('holds the timers the clock was moved past, due, and fires one at a step, late', async () => {
    const { done, startMain, leftToPerson, until } = testing(buildOf(timing));
    await startMain();
    await leftToPerson(1);
    await until('a timer to wait', ({ timers }) => timers.length === 1);
    await done({ kind: 'pause' });
    await done({ kind: 'clock', move: { by: 10_000 } });
    const moved = await until('the clock to move', ({ clock }) => clock === startedAt + 10_000);
    // A run's next timer is the one told: its later one shows once this fired.
    // Made by the `await time.delay(after)` of `noting`, as the clock started.
    expect(moved.timers).toEqual([{ of: { start: 'main' }, at: startedAt + 1000, due: true }]);
    // Where it was made is the wait's to say.
    expect(moved.starts.get('main')?.waits[0]?.set).toEqual(madeAt('noting', 5));
    expect(moved.logs).toEqual([]);
    expect(moved.run?.paused).toBe(true);
    await done({ kind: 'step' });
    const first = await until(
      'the first timer to fire, the second held',
      ({ logs, timers }) => logs.length === 1 && timers[0]?.at === startedAt + 5000,
    );
    expect(logged(first)).toEqual([['short', 10_000]]);
    expect(first.timers).toEqual([{ of: { start: 'main' }, at: startedAt + 5000, due: true }]);
  });
});

describe('a playing run', () => {
  it('lets every answer through and jumps to each timer, until a call is held', async () => {
    const { startMain, until, view } = testing(fixtureBuild());
    await startMain();
    // The welcome's mail passed by itself; the reminder's timer was jumped to, an hour on.
    await until('the reminder to be sent', ({ calls }) => calls.get(3)?.state === 'done');
    expect(view.get().clock).toBe(startedAt + 3_600_000);
    expect(view.get().run?.end).toBeUndefined();
    tested?.close();

    const second = testing(fixtureBuild());
    await second.until('the mail to load', ({ standIns }) => standIns.has('mail'));
    await second.done({ kind: 'standIn', id: 'mail', command: { kind: 'hold', next: true } });
    await second.startMain();
    await second.leftToPerson(1);
    const held = await second.until('the timer to wait', ({ timers }) => timers.length === 1);
    // A call waits for the person: the clock stays, and the reminder's timer waits its hour.
    expect(held.clock).toBe(startedAt);
    expect(held.timers).toEqual([
      { of: { context: 'welcome/1' }, at: startedAt + 3_600_000, due: false },
    ]);
    expect(held.contexts.get('welcome/1')?.waits[0]?.set).toEqual(madeAt('reminder', 11));
    expect(held.next?.step?.kind).toBe('timer');
  });

  it('fires the timers the clock is moved past in order, the clock at each in turn', async () => {
    const { done, startMain, leftToPerson, until } = testing(buildOf(timing));
    await startMain();
    const waiting = await leftToPerson(1);
    expect(waiting.clock).toBe(startedAt);
    await done({ kind: 'clock', move: { by: 10_000 } });
    const moved = await until(
      'both timers to fire',
      ({ logs, clock }) => logs.length === 2 && clock === startedAt + 10_000,
    );
    expect(logged(moved)).toEqual([
      ['short', 1000],
      ['long', 5000],
    ]);
    expect(moved.timers).toEqual([]);
  });

  it('moves the clock to a timer, firing it, and never back', async () => {
    const { done, send, startMain, leftToPerson, until } = testing(buildOf(timing));
    await startMain();
    await leftToPerson(1);
    const { timers } = await until('a timer to wait', (viewed) => viewed.timers.length === 1);
    const [short] = timers;
    if (short === undefined) {
      throw new Error('No timer waits.');
    }
    const { due: _, ...timer } = short;
    await done({ kind: 'clock', move: { timer } });
    const moved = await until('the short timer to fire', ({ logs }) => logs.length === 1);
    expect(logged(moved)).toEqual([['short', 1000]]);
    await until('the clock to arrive', ({ clock }) => clock === startedAt + 1000);
    expect(await send({ kind: 'clock', move: { to: startedAt } })).toMatchObject({
      kind: 'refused',
    });
  });
});

describe('the clock moved by hand while a module answers a call', () => {
  const day = 86_400_000;

  /** Every two days a letter is posted, and the next wait begins once it was; `beside` runs too. */
  const posting = (beside: readonly string[]) =>
    program(
      "from '/std/log' import * as log",
      "from '/std/time' import * as time",
      'extern live async fn ask(question: String) -> Int',
      'extern live async fn post(letter: Int) -> Int',
      'live async fn noting(text: String, after: time.Duration):',
      '  await time.delay(after)',
      '  log.info(text)',
      'live async fn posting():',
      '  for letter in 1..=3:',
      '    await time.delay(2d)',
      '    _ = await post(letter)',
      '    log.info(`posted ${letter}`)',
      'live async fn main() -> Int:',
      '  const posted = posting()',
      ...beside,
      '  const answer = await ask("How many?")',
      '  await posted',
      '  answer',
    );

  /** Answers a letter when told to, and says it waits for the person when told that. */
  const post = () =>
    writtenHost(
      '/pkg/host/post.ts',
      [
        'let posted;',
        "export default { '/pkg/main.post(Int)': () => new Promise((resolve) => { posted = resolve; }) };",
        'export const playground = {',
        "  id: 'post',",
        '  connect: (base) => base.commands((command) =>',
        "    command === 'answer' ? posted(1n) : base.needsPerson(true)),",
        '};',
      ].join('\n'),
    );

  /** A run whose clock was moved seven days, as its first letter is being posted. */
  async function moved(beside: readonly string[] = []) {
    const session = testing(buildOf(posting(beside), [post()]), { answersWithin: 1000 });
    const { startMain, leftToPerson, done, until } = session;
    await startMain();
    await leftToPerson(1);
    await until('the first timer', ({ timers }) => timers[0]?.at === startedAt + 2 * day);
    await done({ kind: 'clock', move: { by: 7 * day } });
    await until('the first letter', ({ starts }) =>
      (starts.get('main')?.waits ?? []).some((wait) => callAwaited(wait) === 2),
    );
    return session;
  }

  it.each([
    ['none is known yet', [], []],
    ['a later one is known', ['  const other = noting("other", 5d)'], [['other', 5 * day]]],
  ] as const)(
    'fires the timers set after each answer at their own times: %s',
    async (_, beside, others) => {
      const { callIs, done, until } = await moved(beside);
      const answer = async (call: number) => {
        await callIs(call, 'open');
        await done({ kind: 'standIn', id: 'post', command: 'answer' });
      };
      await answer(2);
      await answer(3);
      await answer(4);
      const over = await until('the clock to arrive', ({ clock }) => clock === startedAt + 7 * day);
      const posted = [2, 4, 6].map((days, index) => [`posted ${index + 1}`, days * day]);
      expect(logged(over)).toEqual(
        [...posted, ...others].sort(([, one], [, other]) => Number(one) - Number(other)),
      );
    },
  );

  it('stays a moment for an answer, and for one that never comes goes on, once', async () => {
    const waits: { readonly end: () => void }[] = [];
    const session = testing(buildOf(posting([]), [post()]), {
      answersWithin: 1000,
      every: (milliseconds, tick) => {
        if (milliseconds === 1000) {
          waits.push({ end: tick });
        }
        return () => undefined;
      },
    });
    const { startMain, leftToPerson, done, until } = session;
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'clock', move: { by: 3 * day } });
    await expect.poll(() => waits.length).toBe(1);
    expect(session.view.get().clock).toBe(startedAt + 2 * day);
    waits[0]?.end();
    await until('the clock to arrive', ({ clock }) => clock === startedAt + 3 * day);
    await done({ kind: 'clock', move: { by: day } });
    await until('the clock to arrive again', ({ clock }) => clock === startedAt + 4 * day);
    expect(waits).toHaveLength(1);
  });

  it('calls the stay off once the call is answered, the next call given a whole one', async () => {
    const waits: { called: 'no' | 'off' }[] = [];
    const session = testing(buildOf(posting([]), [post()]), {
      answersWithin: 1000,
      every: (milliseconds) => {
        const wait: (typeof waits)[number] = { called: 'no' };
        if (milliseconds === 1000) {
          waits.push(wait);
        }
        return () => {
          wait.called = 'off';
        };
      },
    });
    const { startMain, leftToPerson, callIs, done } = session;
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'clock', move: { by: 7 * day } });
    await expect.poll(() => waits).toEqual([{ called: 'no' }]);
    await done({ kind: 'standIn', id: 'post', command: 'answer' });
    await callIs(3, 'open');
    await expect.poll(() => waits).toEqual([{ called: 'off' }, { called: 'no' }]);
  });

  it('arrives past a call whose stand-in waits for the person', async () => {
    const { done, until, view } = await moved();
    await done({ kind: 'standIn', id: 'post', command: 'wait' });
    await until('the clock to arrive', ({ clock }) => clock === startedAt + 7 * day);
    expect(view.get().calls.get(2)?.state).toBe('open');
  });
});

describe('playing, with a person watching', () => {
  /** A timer alone: nothing waits for a person, so play jumps to it. */
  const waiting = program(
    "from '/std/time' import * as time",
    'live async fn main() -> Int:',
    '  await time.delay(1h)',
    '  7',
  );
  const lingers = 900;

  /** A session that stays `lingers` before a jump, and the waits it started, each to end by hand. */
  function lingering() {
    const waits: { readonly end: () => void; called: 'no' | 'off' }[] = [];
    const session = testing(buildOf(waiting), {
      lingers,
      every: (milliseconds, tick) => {
        if (milliseconds !== lingers) {
          return () => undefined;
        }
        const wait: (typeof waits)[number] = { end: tick, called: 'no' };
        waits.push(wait);
        return () => {
          wait.called = 'off';
        };
      },
    });
    return { ...session, waits };
  }

  it('stays a moment where it is before the clock jumps to the next timer', async () => {
    const { startMain, until, ended, waits } = lingering();
    await startMain();
    const stayed = await until('the timer to be next', ({ next }) => next?.step?.kind === 'timer');
    await expect.poll(() => waits.length).toBe(1);
    expect(stayed.clock).toBe(startedAt);
    expect(stayed.run?.life).toBe('live');
    waits[0]?.end();
    const over = await ended();
    expect(over.clock).toBe(startedAt + 3_600_000);
    expect(over.starts.get('main')?.returned).toEqual(int(7));
    expect(waits).toHaveLength(1);
  });

  it('calls the jump off when the person pauses first', async () => {
    const { startMain, until, done, waits } = lingering();
    await startMain();
    await until('the timer to be next', ({ next }) => next?.step?.kind === 'timer');
    await expect.poll(() => waits.length).toBe(1);
    await done({ kind: 'pause' });
    expect(waits[0]?.called).toBe('off');
    const paused = await until('the pause', ({ run }) => run?.paused === true);
    expect(paused.clock).toBe(startedAt);
  });

  it('calls the jump off when the session is closed, and tells nothing after', async () => {
    const { startMain, until, session, view, waits } = lingering();
    await startMain();
    await until('the timer to be next', ({ next }) => next?.step?.kind === 'timer');
    await expect.poll(() => waits.length).toBe(1);
    session.close();
    expect(waits[0]?.called).toBe('off');
    const before = view.get();
    waits[0]?.end();
    expect(view.get()).toBe(before);
  });
});

describe('the clock moved by hand past a deadline over a call its module never answers', () => {
  /** A letter posted with a day's deadline: the timer is what ends the wait. */
  const racing = program(
    "from '/std/time' import * as time",
    'extern live async fn post(letter: Int) -> Int',
    'live async fn main() -> Int:',
    '  await select:',
    '    case post(1) as given:',
    '      given',
    '    case time.delay(1d):',
    '      0',
  );

  it('fires the deadline, the call let go of', async () => {
    const silent = writtenHost(
      '/pkg/host/post.ts',
      "export default { '/pkg/main.post(Int)': () => new Promise(() => undefined) };",
    );
    const { startMain, callIs, done, until, ended } = testing(buildOf(racing, [silent]));
    await startMain();
    await callIs(1, 'open');
    await until('the deadline to wait', ({ timers }) => timers.length === 1);
    await done({ kind: 'clock', move: { by: 3 * 86_400_000 } });
    const over = await ended();
    expect(over.starts.get('main')?.returned).toEqual(int(0));
    expect(over.calls.get(1)?.state).toBe('withdrawn');
    // The run ended by itself at its deadline, and the clock stays where it ended.
    expect(over.clock).toBe(startedAt + 86_400_000);
  });
});
