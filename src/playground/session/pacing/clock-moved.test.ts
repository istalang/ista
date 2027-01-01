/**
 * The clock moved by hand over calls a module answers (docs/arch/playground.md, Pacing): it stays
 * a moment for each answer on its way, so the timers set after one fire at their own times, and
 * goes on past a call that is never answered.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { timersOf } from '../../page/held/timers-due.ts';
import { callAwaited } from '../../protocol/awaited.ts';
import { writtenHost } from '../../testing/fixture.test-kit.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { int } from '../record/statement-record.test-kit.ts';
import { sessionTest, startedAt } from '../session.test-kit.ts';

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

const logged = ({ logs }: { readonly logs: readonly { text: string; at: number }[] }) =>
  logs.map(({ text, at }) => [text, at - startedAt]);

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
    await until(
      'the first timer',
      (viewed) => timersOf(viewed, 'atOnce')[0]?.at === startedAt + 2 * day,
    );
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
    await until('the deadline to wait', (viewed) => timersOf(viewed, 'atOnce').length === 1);
    await done({ kind: 'clock', move: { by: 3 * 86_400_000 } });
    const over = await ended();
    expect(over.starts.get('main')?.returned).toEqual(int(0));
    expect(over.calls.get(1)?.state).toBe('withdrawn');
    // The run ended by itself at its deadline, and the clock stays where it ended.
    expect(over.clock).toBe(startedAt + 86_400_000);
  });
});
