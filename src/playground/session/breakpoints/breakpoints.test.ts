/**
 * Breakpoints through a session (docs/arch/playground.md, Breakpoints), as a page sets them and
 * plays from one to the next: where the run stops, and where it is said to stand.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { sessionTransport } from '../../page/session-transport.ts';
import { viewOf } from '../../page/view.ts';
import { streamOf } from '../../protocol/ran-by.ts';
import { ownCodeShown } from '../../protocol/seen/paths-shown.ts';
import type { Place } from '../../protocol/seen/place.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { closedAfterEach } from '../record/statement-record.test-kit.ts';
import { b, main, session as stepped } from '../stepping.test-kit.ts';

const testing = closedAfterEach(afterEach);
const module = '/pkg/main';

type Session = ReturnType<typeof stepped>;

/** Has `tested`'s run stop at `lines` of the program, or of the module `of`. */
const stopAt = ({ done }: Pick<Session, 'done'>, lines: readonly number[], of = module) =>
  done({
    kind: 'breakpoints',
    at: lines.map((line) => ({ module: of, line, on: true })),
    on: true,
  });

/** The place of the hit numbered `count`, once told. */
const hitOf = async ({ until, view }: Pick<Session, 'until' | 'view'>, isIt: () => boolean) => {
  await until('a breakpoint to be come to', ({ hit }) => hit !== undefined && isIt());
  return view.get().hit;
};

/** The lines the run stops at, played on from each to the next, until it goes on past them all. */
async function stops(tested: Session): Promise<string[]> {
  const { done, view, lineAt, until } = tested;
  const lines: string[] = [];
  let place: Place | undefined = await hitOf(tested, () => true);
  while (place !== undefined) {
    const last: Place = place;
    // biome-ignore lint/performance/noAwaitInLoops: each is played on to from the last.
    lines.push(`${view.get().moments[last.moment]?.stream} ${await lineAt(last)}`);
    await done({ kind: 'play', from: last });
    const { hit } = await until(
      'the next breakpoint, or the end',
      ({ hit: now, run }) => (now !== undefined && now !== last) || run?.life === 'ended',
    );
    place = hit === last ? undefined : hit;
  }
  return lines;
}

describe('a run with breakpoints', () => {
  it('stops at one in a context, paused, and plays on to the next', async () => {
    const tested = stepped(testing);
    // The line after the wait of `job`, which each of the two contexts comes to an hour later.
    await stopAt(tested, [13]);
    await tested.startMain();
    const place = await hitOf(tested, () => true);
    expect(tested.view.get().run).toMatchObject({ life: 'live', paused: true });
    expect(tested.view.get().moments[place?.moment ?? -1]?.stream).toBe('context:a');
    expect(await stops(tested)).toEqual(['context:a 13', 'context:b 13']);
    expect(tested.view.get().run?.end).toEqual({ how: 'finished' });
  });

  it('ends a move of the clock by hand that it cuts, told with where the move was going', async () => {
    const hour = 3_600_000;
    const week = 7 * 24 * hour;
    // Playing never jumps by itself here: the clock goes on by the hand's move alone.
    const tested = stepped(testing, undefined, { lingers: week });
    await stopAt(tested, [13]);
    await tested.startMain();
    const started = tested.view.get().clock ?? 0;
    await tested.done({ kind: 'clock', move: { by: week } });
    const place = await hitOf(tested, () => true);
    expect(tested.view.get()).toMatchObject({ clock: started + hour, cutMove: started + week });
    await tested.done({ kind: 'play', ...(place === undefined ? {} : { from: place }) });
    const on = await tested.until('the run to go on', ({ hit }) => hit !== place);
    // The rest of the week is no one's: Play runs the program on and moves no clock.
    expect(on).toMatchObject({ clock: started + hour });
    expect(on.cutMove).toBeUndefined();
  });

  it('says no move was cut at a stop that cut none, after one that did', async () => {
    const week = 604_800_000;
    const tested = stepped(testing, undefined, { lingers: week });
    await stopAt(tested, [13]);
    await tested.startMain();
    await tested.done({ kind: 'clock', move: { by: week } });
    const cut = await hitOf(tested, () => true);
    expect(tested.view.get().cutMove).toBeDefined();
    // A line that already ran, stood at by playing on from the run's first moment: no move is under way.
    await stopAt(tested, [5]);
    await tested.done({ kind: 'play', from: { moment: 0 } });
    const { cutMove } = await tested.until('the earlier stop', ({ hit }) => hit !== cut);
    expect(tested.view.get().hit).toBeDefined();
    expect(cutMove).toBeUndefined();
  });

  it('says no move was cut where the clock is already where the move was going', async () => {
    const hour = 3_600_000;
    const tested = stepped(testing, undefined, { lingers: hour });
    await stopAt(tested, [13]);
    await tested.startMain();
    const started = tested.view.get().clock ?? 0;
    // To the very instant of the timers, as a press on a timer's mark moves it: nothing is left of it.
    await tested.done({ kind: 'clock', move: { by: hour } });
    await hitOf(tested, () => true);
    expect(tested.view.get().clock).toBe(started + hour);
    expect(tested.view.get().cutMove).toBeUndefined();
  });

  it('stops twice in one stretch, and in a function a line calls', async () => {
    const tested = stepped(testing);
    await stopAt(tested, [5, 16]);
    await tested.startMain();
    expect(await stops(tested)).toEqual([
      'start:main 5',
      'start:main 16',
      'context:a 5',
      'context:b 5',
    ]);
  });

  it('stops at a line of a library', async () => {
    const tested = stepped(testing);
    await stopAt(tested, [2], '/lib/kit/api');
    await tested.startMain();
    expect(await stops(tested)).toEqual(['start:main kit 2']);
  });

  const looping = program(
    'live async fn main() -> Int:',
    '  let sum = 0',
    '  for n in [1, 2, 3]:',
    '    sum += n',
    '  sum',
  );

  it('stops at each pass of a loop, though the run is over by then', async () => {
    const tested = stepped(testing, looping);
    await stopAt(tested, [4]);
    await tested.startMain();
    expect(await stops(tested)).toEqual(['start:main 4', 'start:main 4', 'start:main 4']);
  });

  it('tells a run that ended standing at one as not paused: the next run plays', async () => {
    const tested = stepped(testing, looping);
    await stopAt(tested, [4]);
    await tested.startMain();
    await tested.ended();
    await hitOf(tested, () => true);
    expect(tested.view.get().run).toMatchObject({ life: 'ended', paused: false });
  });

  it('stops once on a line whose block runs over and over on it', async () => {
    const tested = stepped(
      testing,
      program(
        'live async fn main() -> Int:',
        '  const all = [1, 2].map { it * 2 }',
        '  all[0] ?? 0',
      ),
    );
    await stopAt(tested, [2]);
    await tested.startMain();
    expect(await stops(tested)).toEqual(['start:main 2']);
  });

  it("stops once on a line that wrote several calls, at the line's first step", async () => {
    const tested = stepped(
      testing,
      program(
        'fn bar(n: Int) -> Int: n + 1',
        'fn foo(a: Int, b: Int) -> Int: a + b',
        'live async fn main() -> Int:',
        '  const x = foo(bar(1), bar(2))',
        '  x',
      ),
    );
    await stopAt(tested, [4]);
    await tested.startMain();
    const hit = await hitOf(tested, () => true);
    expect((await tested.standAt(hit))?.words).toEqual({
      from: { line: 4, column: 17 },
      to: { line: 4, column: 23 },
    });
    expect(await stops(tested)).toEqual(['start:main 4']);
  });

  it('passes one switched off, and all with them switched off', async () => {
    const tested = stepped(testing, looping);
    const at = [
      { module, line: 2, on: false },
      { module, line: 5, on: true },
    ];
    await tested.done({ kind: 'breakpoints', at, on: true });
    await tested.startMain();
    expect(await stops(tested)).toEqual(['start:main 5']);
    await tested.done({ kind: 'breakpoints', at, on: false });
    await tested.startMain();
    const { hit } = await tested.until('the second run to end', ({ run }) => run?.life === 'ended');
    expect(hit).toBeUndefined();
  });

  it('is stepped to on the way of a step over the call that comes to it', async () => {
    const tested = stepped(testing);
    await tested.startMain();
    await tested.ended();
    await stopAt(tested, [5]);
    const from = await tested.at({ start: 'main' }, 15);
    const { place } = await tested.step('over', { start: 'main' }, from);
    expect(await tested.lineAt(place)).toBe('5');
  });

  it.each([
    ['main', main],
    ['the other context', b],
  ])('is left by a step of %s, which stood still since before it', async (_, of) => {
    const tested = stepped(testing);
    await stopAt(tested, [13]);
    await tested.startMain();
    const hit = await hitOf(tested, () => true);
    const { moments } = tested.view.get();
    expect(moments[hit?.moment ?? -1]?.stream).toBe('context:a');
    // As a page asks from the breakpoint with `of` selected: from where `of` stood by then.
    const stream = streamOf(of);
    const stood = moments.findLast(
      (moment) => moment?.stream === stream && moment.moment < (hit?.moment ?? 0),
    );
    const { place } = await tested.done({
      kind: 'stepTo',
      way: 'over',
      of,
      from: { moment: stood?.moment ?? -1 },
      ...(hit === undefined ? {} : { after: hit }),
      paths: ownCodeShown,
    });
    // The run goes on until the next breakpoint on the way, the other context's own.
    expect(place).not.toEqual(hit);
    expect(tested.view.get().moments[place?.moment ?? -1]?.stream).toBe('context:b');
    expect(await tested.lineAt(place)).toContain('13');
  });

  it('is not come to by a step that stands before it, though the run ended past it', async () => {
    const tested = stepped(
      testing,
      program(
        "from '/std/time' import * as time",
        'live async fn main() -> Int:',
        '  await time.delay(1h)',
        '  const one = 1',
        '  const two = 2',
        '  one + two',
      ),
    );
    await stopAt(tested, [5]);
    await tested.done({ kind: 'pause' });
    await tested.startMain();
    await tested.until('main to wait', ({ next }) => next?.step?.kind === 'timer');
    const { moments } = tested.view.get();
    const { place } = await tested.step('over', main, { moment: moments.length - 1 });
    const { hit, run: over } = await tested.ended();
    expect(over?.end).toEqual({ how: 'finished' });
    expect(await tested.lineAt(place)).toBe('4');
    expect(hit).toBeUndefined();
  });

  it('says one may have been passed where a stretch ran longer than is kept, until the next run', async () => {
    const tested = stepped(testing, looping, { stepsKept: 4 });
    await stopAt(tested, [2]);
    await tested.startMain();
    const { hit, missedHits } = await tested.ended();
    expect(hit).toBeUndefined();
    expect(missedHits).toBe(true);
    await stopAt(tested, []);
    await tested.startMain();
    expect((await tested.ended()).missedHits).toBe(false);
  });

  it('plays again as a run begins clean after one stopped it', async () => {
    const tested = stepped(testing);
    await stopAt(tested, [13]);
    await tested.startMain();
    await hitOf(tested, () => true);
    await stopAt(tested, []);
    await tested.startMain();
    await tested.ended();
    expect(tested.view.get().run).toMatchObject({ paused: false, end: { how: 'finished' } });
  });
});

describe('the lines stopped at', () => {
  const text = [runtimeImport, '', 'live async fn main() -> Int:', '  const one = 1', '  one + 1'];
  const lines = ({ view }: Pick<Session, 'view'>) =>
    view.get().breakpoints.at.map(({ line, stands }) => (stands ? line : `${line}?`));

  it('go to the next that begins a statement, one that has none kept standing on nothing', async () => {
    const tested = stepped(testing, program(...text));
    await stopAt(tested, [2, 4, 90]);
    expect(lines(tested)).toEqual([4, '90?']);
  });

  it('follow their line as the text is edited, and stop the run there', async () => {
    const tested = stepped(testing, program(...text));
    tested.session.made(buildOf(program(...text)));
    await stopAt(tested, [5]);
    tested.session.made(
      buildOf(program(...text.slice(0, 3), '  const zero = 0', ...text.slice(3))),
    );
    expect(lines(tested)).toEqual([6]);
    await tested.startMain();
    expect(await stops(tested)).toEqual(['start:main 6']);
  });

  it('follow the text they were given with, until a build has their file', async () => {
    const tested = testing();
    const left = program('fn (', ...text);
    await tested.done({
      kind: 'breakpoints',
      at: [{ module, line: 6, on: true }],
      on: true,
      texts: { [module]: left },
    });
    expect(await tested.done({ kind: 'built', module })).toEqual({ text: left });
    // Mended since, with two lines typed above.
    tested.session.made(buildOf(program('# One.', '# Two.', ...text)));
    expect(lines(tested)).toEqual([7]);
  });
});

describe('a stop at a breakpoint', () => {
  const goingOn = program(
    runtimeImport,
    "from '/std/time' import * as time",
    'ista async fn job(n: Int) -> Int:',
    '  await time.delay(1h)',
    '  n + 1',
    'live async fn main() -> Int:',
    '  const a = runtime.once("a") job(1)',
    '  await time.delay(1ms)',
    '  const five = 5',
    '  five',
  );

  it('holds what goes on after main, whose last stretch it is in', async () => {
    const tested = stepped(testing, goingOn);
    await stopAt(tested, [9]);
    await tested.startMain();
    await hitOf(tested, () => true);
    const { clock } = await tested.startIs('main', 'returned');
    expect(tested.view.get().run).toMatchObject({ life: 'live', paused: true });
    // Nothing passes: the context waits its hour still, the clock where it was.
    await tested.done({ kind: 'breakpoints', on: true });
    expect(tested.view.get().contexts.get('a')?.state).toBe('waiting');
    expect(tested.view.get().clock).toBe(clock);
    await tested.done({ kind: 'play' });
    await tested.ended();
  });

  it('is over once anything passes, so a page that comes later is not put there', async () => {
    const tested = stepped(testing, goingOn);
    await stopAt(tested, [9]);
    await tested.startMain();
    await hitOf(tested, () => true);
    await tested.startIs('main', 'returned');
    await tested.done({ kind: 'step' });
    const { hit } = await tested.ended();
    expect(hit).toBeUndefined();
    const late = viewOf(sessionTransport(tested.session));
    expect(late.get().position).toBeUndefined();
    late.close();
  });

  it('is no pause of the person’s, played to from a place they paused at', async () => {
    const tested = stepped(testing, goingOn);
    await tested.startMain();
    await tested.ended();
    await stopAt(tested, [9]);
    await tested.done({ kind: 'pause' });
    await tested.done({ kind: 'play', from: { moment: 0 } });
    expect(await tested.lineAt(tested.view.get().hit)).toBe('9');
    await stopAt(tested, []);
    await tested.startMain();
    const { run } = await tested.ended();
    expect(run).toMatchObject({ paused: false });
  });
});
