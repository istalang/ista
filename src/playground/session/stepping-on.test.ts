/**
 * Stepping where the record ends (docs/arch/playground.md, Stepping), through a session: what a step
 * lets through to get where it goes, and what ends it short.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import type { Viewed } from '../page/view.ts';
import { type RanBy, ranOf } from '../protocol/ran-by.ts';
import { ownCodeShown } from '../protocol/seen/paths-shown.ts';
import type { Place } from '../protocol/seen/place.ts';
import { writtenHost } from '../testing/fixture.test-kit.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { b, main, session } from './stepping.test-kit.ts';
import { nested, twoJobsAwaiting, twoLines } from './stepping-programs.test-kit.ts';

const testing = closedAfterEach(afterEach);

/** Whether a context's job was told awaiting the call its live code made. */
const jobAwaits = ({ moments }: Viewed) =>
  moments.some(({ stream, what }) => stream.startsWith('job:') && what.kind === 'awaited');

const isSavedBy = ({ moments }: Viewed, name: string) =>
  moments.some((moment) => moment?.stream === name && moment.what.kind === 'saved');

/** The program paused with both contexts at their waits. */
async function waiting() {
  const tested = session(testing, nested);
  await tested.done({ kind: 'pause' });
  await tested.startMain();
  const viewed = await tested.until(
    'both contexts to be told waiting',
    (each) => isSavedBy(each, 'context:a') && isSavedBy(each, 'context:b'),
  );
  const newest = (stream: string): Place => ({
    moment: viewed.moments.findLast((moment) => moment?.stream === stream)?.moment ?? -1,
  });
  return { ...tested, newest };
}

describe('stepping where the record ends', () => {
  it('lets through what it takes for its context to go on, and is paused there', async () => {
    const { step, newest, lineAt, view } = await waiting();
    const stepped = await step('over', b, newest('context:b'));
    expect(stepped.short).toBeUndefined();
    expect(await lineAt(stepped.place)).toBe('13.');
    // The other's timer is due first, so it ran meanwhile.
    expect(view.get().contexts.get('a')?.state).toBe('returned');
    expect(view.get().run).toMatchObject({ paused: true });
    expect(view.get().moments[stepped.place?.moment ?? -1]?.stream).toBe('context:b');
  });

  it('stands where the same step over what already ran does', async () => {
    const { walked, newest } = await waiting();
    expect(await walked(['over', 'over'], main, newest('start:main'))).toEqual(['22.', '22.']);
  });

  const asking = program(
    runtimeImport,
    "from '/std/time' import * as time",
    'extern live async fn ask(question: String) -> Int',
    'ista async fn order() -> Int:',
    '  const got = await runtime.delegate ask("How many?")',
    '  got + 1',
    'live async fn main() -> Int:',
    '  await runtime.once("k") order()',
  );
  const order: RanBy = { context: 'k' };

  it('ends at a call that waits for the person, and goes on once it is answered', async () => {
    const { step, startMain, leftToPerson, done, contextIs, lineAt, until, view } = session(
      testing,
      asking,
    );
    await startMain();
    await leftToPerson(1);
    await contextIs('k', 'waiting');
    const { moments } = await until('its save to be told', (viewed) =>
      viewed.moments.some(({ stream, what }) => stream === 'context:k' && what.kind === 'saved'),
    );
    const from = {
      moment: moments.findLast((moment) => moment?.stream === 'context:k')?.moment ?? -1,
    };
    const stopped = await step('over', order, from);
    expect(stopped).toEqual({ place: from, short: 'person', call: 1 });
    expect(view.get().run).toMatchObject({ paused: true });
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '4' } });
    const gone = await step('over', order, from);
    expect(gone.short).toBeUndefined();
    expect(await lineAt(gone.place)).toBe('6.');
  });

  /** `sara` waits for the person, `reza` for a timer, and `main` for `sara`. */
  const two = program(
    runtimeImport,
    "from '/std/time' import * as time",
    'extern live async fn ask(question: String) -> Int',
    'ista async fn asked() -> Int:',
    '  await runtime.delegate ask("How many?")',
    'ista async fn timed() -> Int:',
    '  await time.delay(2d)',
    '  1',
    'live async fn main() -> Int:',
    '  const sara = runtime.once("sara") asked()',
    '  const reza = runtime.once("reza") timed()',
    '  await sara + await reza',
  );
  async function twoWaiting() {
    const tested = session(testing, two);
    await tested.startMain();
    await tested.leftToPerson(1);
    const { moments, clock = 0 } = await tested.until(
      'all three to wait, and the job that asks',
      (viewed) =>
        ['start:main', 'context:sara', 'context:reza'].every((name) =>
          viewed.moments.some(({ stream, what }) => stream === name && what.kind === 'awaited'),
        ) && jobAwaits(viewed),
    );
    const newest = (stream: string): Place => ({
      moment: moments.findLastIndex((moment) => moment.stream === stream),
    });
    return { ...tested, newest, clock };
  }

  it('is held back by no answer another context waits for, the clock moved to its timer', async () => {
    const { step, newest, lineAt, view, clock } = await twoWaiting();
    const stepped = await step('over', { context: 'reza' }, newest('context:reza'));
    expect(stepped.short).toBeUndefined();
    expect(await lineAt(stepped.place)).toBe('8.');
    expect((view.get().clock ?? 0) - clock).toBe(2 * 86_400_000);
    expect(view.get().calls.get(1)).toMatchObject({ state: 'open', toAnswer: true });
  });

  it('ends where its context waits for the person through one it awaits', async () => {
    const { step, newest, view, clock } = await twoWaiting();
    const from = newest('start:main');
    expect(await step('over', main, from)).toEqual({ place: from, short: 'person', call: 1 });
    // Nothing of another context was let through for it.
    expect(view.get().clock).toBe(clock);
  });

  it('ends where one it awaits asks the person, whatever timer stands beside, and goes there', async () => {
    const reminded = program(
      runtimeImport,
      "from '/std/time' import * as time",
      'extern live async fn ask(question: String) -> Int',
      'ista async fn asked() -> Int:',
      '  const reply = runtime.delegate ask("How many?")',
      '  while true:',
      '    const reminder = time.delay(2d)',
      '    await select:',
      '      case reply as got: return got',
      '      case reminder: ()',
      'live async fn main() -> Int:',
      '  await runtime.once("k") asked()',
    );
    const { step, done, startMain, leftToPerson, until, view } = session(testing, reminded);
    await startMain();
    await leftToPerson(1);
    const { moments, clock } = await until(
      'both to wait, and the job that asks',
      (viewed) =>
        ['start:main', 'context:k'].every((name) =>
          viewed.moments.some(({ stream, what }) => stream === name && what.kind === 'awaited'),
        ) && jobAwaits(viewed),
    );
    const from = { moment: moments.findLastIndex((moment) => moment?.stream === 'start:main') };
    expect(await step('over', main, from)).toEqual({ place: from, short: 'person', call: 1 });
    // Who asks is the context's job, where its live code awaits the call.
    const place = {
      moment: view.get().moments.findLastIndex((each) => each?.stream === 'job:0:0:k'),
    };
    expect(view.get().clock).toBe(clock);
    // The context's own wait goes on by its timer, whatever its job ran since it stood there:
    // stepped as a page steps it from the place looked at, the job's.
    const stood = { moment: moments.findLastIndex((moment) => moment?.stream === 'context:k') };
    const own = await done({
      kind: 'stepTo',
      way: 'over',
      of: order,
      paths: ownCodeShown,
      from: stood,
      after: place,
    });
    expect(own.short).toBeUndefined();
    expect(view.get().moments[own.place?.moment ?? -1]?.stream).toBe('context:k');
    expect(view.get().clock).toBeGreaterThan(clock ?? 0);
  });

  it('is let go of by whatever else the person does to the pace', async () => {
    const never = writtenHost(
      '/pkg/host/never.ts',
      "export default { '/pkg/main.ask(String)': () => new Promise(() => undefined) };",
    );
    const { step, startMain, until, done, view } = session(
      testing,
      asking,
      { answersWithin: 60_000 },
      [never],
    );
    await startMain();
    const isWait = ({ stream, what }: Viewed['moments'][number]) =>
      stream === 'start:main' && what.kind === 'awaited';
    const { moments } = await until('main to wait', (viewed) => viewed.moments.some(isWait));
    const stepping = step('over', main, { moment: moments.findLastIndex(isWait) });
    await done({ kind: 'pause' });
    expect((await stepping).short).toBe('left');
    expect(view.get().run).toMatchObject({ paused: true });
  });

  describe.each([
    ['goes on later', twoJobsAwaiting()],
    [
      'never goes on, awaiting the person',
      twoJobsAwaiting('await runtime.delegate ask("How many?")'),
    ],
  ])("from a job's end, where its context %s", (_when, text) => {
    /** The jobs told awaiting, in the order they began. */
    const jobsAwaiting = ({ moments }: Viewed) => [
      ...new Set(
        moments.flatMap(({ stream, what }) =>
          stream.startsWith('job:') && what.kind === 'awaited' ? [stream] : [],
        ),
      ),
    ];

    it('goes into the other job no further than where it next stops', async () => {
      const { step, startMain, until, lineAt, view } = session(testing, text);
      await startMain();
      const viewed = await until('both jobs to wait', (each) => jobsAwaiting(each).length > 1);
      const { moments } = viewed;
      const [one = '', other = ''] = jobsAwaiting(viewed);
      const waits = { moment: moments.findLast(({ stream }) => stream === one)?.moment ?? -1 };
      expect(await lineAt(waits)).toBe(`${twoLines.oneFirst}.`);
      const ended = await step('over', ranOf(one), waits);
      expect(await lineAt(ended.place)).toBe(`${twoLines.oneLast}.`);
      const into = await step('into', ranOf(one), ended.place);
      expect(into.short).toBeUndefined();
      expect(await lineAt(into.place)).toBe(`${twoLines.otherSecond}.`);
      // Its one wait more is still to come: the run was let no further than the line stood on.
      const told = view.get().moments.filter(({ stream }) => stream === other);
      expect(told.filter(({ what }) => what.kind === 'awaited')).toHaveLength(2);
      expect(told.some(({ what }) => what.kind === 'returned')).toBe(false);
    });
  });
});
