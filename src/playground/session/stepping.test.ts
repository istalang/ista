/**
 * Stepping as a debugger does (docs/arch/playground.md, Stepping), through a session: where each
 * way of stepping stands, over what already ran and over what a step lets run, the two alike.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import type { HostAddress } from '../../runtime/host/boundary/host-modules.ts';
import { lineStoodOn, linesOf } from '../history/lines.ts';
import type { StepWay } from '../history/stepping.ts';
import type { Viewed } from '../page/view.ts';
import type { Place, Stepped } from '../protocol/page-commands.ts';
import { type RanBy, ranOf } from '../protocol/ran-by.ts';
import { buildOf, linkedKit, program, writtenHost } from '../testing/fixture.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';

const testing = closedAfterEach();

const api = program(
  'fn each(count: Int, block: fn(Int) -> Int) -> Int:',
  '  const first = block(count)',
  '  first + 1',
);

/** Nested calls of the person's, a library's call given a block of theirs, and two contexts. */
const nested = program(
  runtimeImport,
  "from '/std/time' import * as time",
  "from '/lib/kit/api' import each",
  'fn inner(n: Int) -> Int:',
  '  const twice = n * 2',
  '  twice',
  'fn outer(n: Int) -> Int:',
  '  const got = inner(n)',
  '  got + 1',
  'ista async fn job(n: Int) -> Int:',
  '  const start = outer(n)',
  '  await time.delay(1h)',
  '  start + 1',
  'live async fn main() -> Int:',
  '  const made = outer(1)',
  '  const lib = each(made) {',
  '    it + 1',
  '  }',
  '  const a = runtime.once("a") job(lib)',
  '  const b = runtime.once("b") job(2)',
  '  const both = await a + await b',
  '  both',
);

const ofContext = /^context:/u;
const line19Or20 = /^(?:19|20)\.?$/u;
const line13 = /^13/u;

const main: RanBy = { start: 'main' };
const a: RanBy = { context: 'a' };
const b: RanBy = { context: 'b' };

function session(text = nested, seams = {}, hosts: readonly HostAddress[] = []) {
  const made = buildOf(text, hosts, linkedKit({ api }));
  if (made.kind !== 'built') {
    throw new Error(`The program did not build: ${JSON.stringify(made.diagnostics)}`);
  }
  const tested = testing(made, seams);
  const { view, done } = tested;
  /** The line `place` shows, a library's marked, and whether it is where its stream stopped. */
  const lineAt = async (place: Place | undefined): Promise<string> => {
    const moment = place && view.get().moments[place.moment];
    if (place === undefined || moment === undefined) {
      return 'nowhere';
    }
    const { stream } = moment;
    const siteAt = async (number: number) => {
      const { stack } = await done({ kind: 'variables', stream, at: number });
      const { steps } = await done({ kind: 'steps', stream, from: number, to: number });
      const ended = steps[0]?.kind === 'return' ? steps[0].frame : undefined;
      const { steps: before } = await done({ kind: 'steps', stream, from: 0, to: number });
      return ended === undefined
        ? stack.find((each) => each.site !== undefined)?.site
        : lineStoodOn(before)?.site;
    };
    const site = place.step === undefined ? moment.site : await siteAt(place.step);
    const whose = site?.library === true ? 'kit ' : '';
    return `${whose}${site?.line ?? '-'}${place.step === undefined ? '.' : ''}`;
  };
  const step = (
    way: StepWay | 'context',
    of: RanBy,
    from: Place | undefined,
    libraries = false,
  ): Promise<Stepped> =>
    done({ kind: 'stepTo', way, of, libraries, ...(from === undefined ? {} : { from }) });
  /** The place of the first statement `of` ran on `line`, the person's own. */
  const at = async (of: RanBy, line: number, library = false): Promise<Place> => {
    const stream = 'start' in of ? `start:${of.start}` : `context:${of.context}`;
    const { steps } = await done({ kind: 'steps', stream, from: 0, to: 9999 });
    const found = linesOf(steps).find(
      ({ site }) => site.line === line && (site.library === true) === library,
    );
    const { moments } = view.get();
    const owner = moments.find(
      (moment) => moment?.stream === stream && (moment.step ?? -1) >= (found?.step ?? 0),
    );
    return { moment: owner?.moment ?? -1, step: found?.step ?? -1 };
  };
  /** The lines `ways` stand on, one after another from `from`. */
  const walked = async (
    ways: readonly StepWay[],
    of: RanBy,
    from: Place | undefined,
    libraries = false,
  ): Promise<string[]> => {
    const lines: string[] = [];
    let place = from;
    for (const way of ways) {
      // biome-ignore lint/performance/noAwaitInLoops: each step is from where the last one stands.
      ({ place } = await step(way, of, place, libraries));
      lines.push(await lineAt(place));
    }
    return lines;
  };
  return { ...tested, step, at, lineAt, walked };
}

/** The program run to its end, whatever a step finds already ran. */
async function ran() {
  const tested = session();
  await tested.startMain();
  await tested.ended();
  return tested;
}

const times = <Way>(count: number, way: Way): Way[] => Array.from({ length: count }, () => way);

describe('stepping over what already ran', () => {
  it('goes over a line, what it calls run whole, to the end of its context', async () => {
    const { walked } = await ran();
    expect(await walked(times(6, 'over'), main, undefined)).toEqual([
      '15',
      '16',
      '19',
      '20',
      // Awaited on, with nothing run between: it is where `main` stopped.
      '21.',
      '22.',
    ]);
  });

  it('goes into the function a line calls, and the next, and over where there is none', async () => {
    const { walked } = await ran();
    expect(await walked(times(7, 'into'), main, undefined)).toEqual([
      '15',
      '8',
      '5',
      '6',
      '9',
      '16',
      '17',
    ]);
  });

  it('goes into a library’s lines only where asked, a block it calls either way', async () => {
    const { at, walked } = await ran();
    const call = await at(main, 16);
    expect(await walked(times(2, 'into'), main, call)).toEqual(['17', '19']);
    expect(await walked(times(4, 'into'), main, call, true)).toEqual([
      'kit 2',
      '17',
      'kit 3',
      '19',
    ]);
  });

  it('goes out to the line that made the call, its work done, and on from there', async () => {
    const { at, walked } = await ran();
    const deep = await at(main, 5);
    expect(await walked(['out', 'out', 'over'], main, deep)).toEqual(['8', '15', '16']);
    // A block a library called is left for the person's own line, never the library's.
    expect(await walked(['out', 'over'], main, await at(main, 17))).toEqual(['16', '19']);
  });

  it('steps in a library’s frame as in any, wherever it was come to', async () => {
    const { at, walked } = await ran();
    const inside = await at(main, 2, true);
    expect(await walked(['over', 'back'], main, inside)).toEqual(['kit 3', 'kit 2']);
    expect(await walked(['out'], main, inside)).toEqual(['16']);
  });

  it('goes back a line at a time, entering no call, to its context’s first', async () => {
    const { at, walked, step } = await ran();
    const last = await at(main, 22);
    expect(await walked(times(5, 'back'), main, last)).toEqual(['21.', '20', '19', '16', '15']);
    // From inside a call, back past its first line is the line that made it.
    expect(await walked(times(2, 'back'), main, await at(main, 6))).toEqual(['5', '8']);
    await expect(step('back', main, await at(main, 15))).rejects.toThrow('the first line it ran');
  });

  it('goes over a wait as over any line, what other contexts did meanwhile passed', async () => {
    const { at, walked } = await ran();
    expect(await walked(['over', 'over'], a, await at(a, 11))).toEqual(['12.', '13.']);
  });

  it('goes on from the line that began a context into its function, line by line', async () => {
    const { walked } = await ran();
    const lines = await walked(times(4, 'over'), a, undefined);
    expect(lines).toEqual(['19', '11', '12.', '13.']);
  });

  it('goes to the next line another context runs, and to the next after it', async () => {
    const { at, step, lineAt, view } = await ran();
    const from = await at(main, 20);
    const first = await step('context', main, from);
    const { stream } = view.get().moments[first.place?.moment ?? -1] ?? { stream: '' };
    expect(stream).toMatch(ofContext);
    expect(await lineAt(first.place)).toMatch(line19Or20);
    const next = await step('context', ranOf(stream), first.place);
    expect(view.get().moments[next.place?.moment ?? -1]?.stream).not.toBe(stream);
  });

  it('stands at the last of what is over, and says nothing is left', async () => {
    const { step, lineAt, at } = await ran();
    const { place } = await step('over', main, await at(main, 22));
    expect(await lineAt(place)).toBe('22.');
    expect(await step('over', main, place)).toEqual({ place, short: 'nothing' });
  });
});

it('steps out past a function that handed on what it called, to the line that waits', async () => {
  const handing = program(
    "from '/std/time' import * as time",
    'live async fn slow(n: Int) -> Int:',
    '  await time.delay(1h)',
    '  n + 1',
    'live fn handed(n: Int) -> Future<Int, Live>:',
    '  slow(n)',
    'live async fn main() -> Int:',
    '  const got = await handed(1)',
    '  got',
  );
  const { walked, at, startMain, ended } = session(handing);
  await startMain();
  await ended();
  // Over runs what it hands on whole, as any call: `main` waits for it.
  expect(await walked(['over'], main, await at(main, 6))).toEqual(['9.']);
  // Alike before the wait, `handed` on the stack still, and after it, `main` on it no more.
  expect(await walked(['out', 'over'], main, await at(main, 3))).toEqual(['8', '9.']);
  expect(await walked(['out', 'over'], main, await at(main, 4))).toEqual(['8', '9.']);
});

/** The program paused with both contexts at their waits. */
async function waiting() {
  const tested = session();
  await tested.done({ kind: 'pause' });
  await tested.startMain();
  const isSavedBy = ({ moments }: Viewed, name: string) =>
    moments.some((moment) => moment?.stream === name && moment.what.kind === 'saved');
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

  it('goes to another context by letting one run', async () => {
    const { step, newest, view, lineAt } = await waiting();
    const from = { moment: view.get().moments.length - 1 };
    const { place } = await step('context', b, from);
    expect(view.get().moments[place?.moment ?? -1]?.stream).not.toBe('context:b');
    expect(await lineAt(place)).toMatch(line13);
    expect(newest('context:b')).toBeDefined();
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
    const { step, startMain, leftToPerson, done, contextIs, lineAt, until, view } = session(asking);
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
    expect(stopped).toEqual({ place: from, short: 'person' });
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
    const tested = session(two);
    await tested.startMain();
    await tested.leftToPerson(1);
    const { moments, clock = 0 } = await tested.until('all three to wait', (viewed) =>
      ['start:main', 'context:sara', 'context:reza'].every((name) =>
        viewed.moments.some(({ stream, what }) => stream === name && what.kind === 'awaited'),
      ),
    );
    const newest = (stream: string): Place => ({
      moment: moments.findLastIndex((moment) => moment?.stream === stream),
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
    expect(await step('over', main, from)).toEqual({ place: from, short: 'person' });
    // Nothing of another context was let through for it.
    expect(view.get().clock).toBe(clock);
  });

  it('is let go of by whatever else the person does to the pace', async () => {
    const never = writtenHost(
      '/pkg/host/never.ts',
      "export default { '/pkg/main.ask(String)': () => new Promise(() => undefined) };",
    );
    const { step, startMain, until, done, view } = session(asking, { answersWithin: 60_000 }, [
      never,
    ]);
    await startMain();
    const isWait = ({ stream, what }: Viewed['moments'][number]) =>
      stream === 'start:main' && what.kind === 'awaited';
    const { moments } = await until('main to wait', (viewed) => viewed.moments.some(isWait));
    const stepping = step('over', main, { moment: moments.findLastIndex(isWait) });
    await done({ kind: 'pause' });
    expect((await stepping).short).toBe('left');
    expect(view.get().run).toMatchObject({ paused: true });
  });
});
