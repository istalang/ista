/**
 * What a host that watches a paced run hears of it as it happens (observer/observer.ts): each commit of a
 * context with where it waits, what made it and what the calls into it did, the runtime's
 * bookkeeping told apart; each wait of live code; and a context's panic.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { lines } from '../../compiler/parser/parse.test-kit.ts';
import { builtAs, recordingBuild } from '../../compiler/recording.test-kit.ts';
import { hearing } from '../observer/observer.test-kit.ts';
import type { Commit, RunObserver } from '../observer/observer.ts';
import type { Ran } from '../observer/runs.ts';
import type { Wait } from '../observer/waits.ts';
import { byClockAndHost } from './driving/world-driving.ts';
import { pacedTest } from './entries/paced-run.test-kit.ts';

const source = lines(
  runtimeImport,
  "from '/std/time' import * as time",
  'extern live async fn ask(who: String) -> String',
  'ista async fn order() -> String:',
  '  await time.delay(1s)',
  '  await runtime.delegate ask("x")',
  'ista fn boom() -> Int: panic("no")',
  'live async fn main() -> String:',
  '  const got = await runtime.once("k") order()',
  '  await time.delay(2s)',
  '  got',
  'live async fn failing() -> Int: await runtime.run("bad") boom()',
  'ista fn plain() -> Int: 4',
  'live async fn plainly() -> Int: await runtime.once("p") plain()',
  'ista async fn guarded() -> Bool:',
  '  match await runtime.isolate(fn(): boom()):',
  '    case Err(_): true',
  '    case _: false',
  'live async fn guarding() -> Bool: await runtime.once("g") guarded()',
);

type Program = Parameters<typeof pacedTest>[0];
const plain: Program = { definition: builtAs(source, {}) };
const main = { kind: 'live', name: 'main' } as const;
const job = { kind: 'job', instance: 'k', job: 0, attempt: 0 } as const;

/** What a host hears of the start `start` of the program, run to its end. */
async function heardOf(
  start: string | undefined,
  { program = plain, ...listened }: Partial<RunObserver> & { readonly program?: Program } = {},
) {
  const commits: Commit[] = [];
  const waits: (readonly [Ran, readonly Wait[]])[] = [];
  const { run } = pacedTest(program, {
    externs: { '/pkg/main.ask(String)': (who: string) => Promise.resolve(`for ${who}`) },
    observer: hearing({
      committed: (commit) => commits.push(commit),
      waiting: (of, where) => waits.push([of, where]),
      ...listened,
    }),
  });
  run.start('main', start === undefined ? {} : { function: start });
  await run.drive(byClockAndHost());
  return { commits, waits };
}

/** A wait as its kind and the line of the author's code it stands at. */
const placed = ({ kind, site, waypoint }: Wait) => [
  kind,
  site && `${site.module}:${String(site.line)}:${String(site.column)}`,
  waypoint,
];

describe('what a host hears of a run', () => {
  it("is each commit of a context's own code, with where it waits and what made it", async () => {
    const { commits } = await heardOf(undefined);
    const own = commits.filter((commit) => commit.own);
    expect(own.map(({ instance, parent, state }) => [instance, parent, state.kind])).toEqual([
      ['k', { kind: 'live', name: 'main' }, 'waiting'],
      ['k', { kind: 'live', name: 'main' }, 'waiting'],
      // A context goes on standing for the next call into it, waiting on nothing.
      ['k', { kind: 'live', name: 'main' }, 'waiting'],
    ]);
    expect(own.map(({ waits }) => waits.map(placed))).toEqual([
      [['timer', '/pkg/main:5:3', undefined]],
      [['job', '/pkg/main:6:3', 'job']],
      [],
    ]);
    expect(own[0]?.waits[0]).toMatchObject({ kind: 'timer', until: 1000n });
    // When it is due is the wait's alone to tell.
    expect(own[0]?.state).toEqual({ kind: 'waiting' });
    // The job's number in its instance, which the call it runs and its delegation carry too.
    expect(own[1]?.waits[0]).toMatchObject({ kind: 'job', job: 0 });
  });

  it("tells the runtime's bookkeeping commits apart, which wait nowhere of the author's", async () => {
    const { commits } = await heardOf(undefined);
    const bookkeeping = commits.filter((commit) => !commit.own);
    expect(bookkeeping.length).toBeGreaterThan(0);
    expect(bookkeeping.every(({ instance }) => instance === 'k')).toBe(true);
  });

  it('is each wait of live code, once, as it comes to it', async () => {
    const { waits } = await heardOf(undefined);
    expect(waits.map(([run, where]) => [run, where.map(placed)])).toEqual([
      [main, [['other', '/pkg/main:9:15', undefined]]],
      [main, [['instance', '/pkg/main:9:15', undefined]]],
      // The context's job, whose block gave back the call's future and returned: it waits at no line.
      [job, [['call', undefined, undefined]]],
      [main, [['timer', '/pkg/main:10:3', undefined]]],
      // It returned: nothing of it waits any more.
      [main, []],
    ]);
  });

  it('tells two timers of one instant apart, each by the future it fills', async () => {
    const twins = lines(
      "from '/std/time' import * as time",
      'live async fn main() -> Int:',
      '  const one = time.delay(1h)',
      '  const other = time.delay(1h)',
      '  await select:',
      '    case one: 1',
      '    case other: 2',
    );
    const { waits } = await heardOf(undefined, { program: { definition: builtAs(twins, {}) } });
    const timers = waits[0]?.[1].flatMap((wait) => (wait.kind === 'timer' ? [wait] : [])) ?? [];
    expect(timers.map(({ until }) => until)).toEqual([3_600_000n, 3_600_000n]);
    expect(new Set(timers.map(({ future }) => future)).size).toBe(2);
  });

  it("counts a plain function of the author's, which resumes no call, as the context's own", async () => {
    const { commits } = await heardOf('/pkg/main.plainly()');
    const own = commits.filter((commit) => commit.own);
    expect(own.map(({ instance, parent, waits }) => [instance, parent, waits])).toEqual([
      ['p', { kind: 'live', name: 'main' }, []],
    ]);
  });

  it('says what the calls into a context did, each in the segment it did it', async () => {
    const { commits } = await heardOf(undefined);
    const told = commits.flatMap(({ own, calls }) => calls.map(({ kind }) => [kind, own]));
    // One call, begun by the first segment and returned two waits later: once the std's own step
    // under its last wait gave it its job's result, which is no work of the program's. A job
    // loop's calls are the runtime's own, and no commit tells them.
    expect(told).toEqual([
      ['began', true],
      ['returned', false],
    ]);
    // It is open at every commit from its beginning to the one that tells its return.
    const returned = commits.findIndex(({ calls }) =>
      calls.some(({ kind }) => kind === 'returned'),
    );
    expect(commits.map(({ open }) => open)).toEqual(
      commits.map((_, at) => (at < returned ? 1 : 0)),
    );
    expect(returned).toBeGreaterThan(1);
  });

  it('shows what a call returned as its record does, and nothing where it tells none', async () => {
    const program = { definition: recordingBuild(source) };
    const calls = async (listened: Parameters<typeof heardOf>[1]) =>
      (await heardOf('/pkg/main.plainly()', listened)).commits.flatMap((commit) => commit.calls);
    const listener = { recording: () => () => undefined };
    const untold = [
      { kind: 'began', function: expect.any(Number) },
      { kind: 'returned', value: undefined },
    ];
    expect(await calls({ program })).toEqual(untold);
    // A build that records nothing has no record to be listened to.
    expect(await calls(listener)).toEqual(untold);
    const [, returned] = await calls({ program, ...listener });
    expect(returned).toEqual({ kind: 'returned', value: 4n });
  });

  it('tells of a panicked segment the calls it began alone', async () => {
    const { commits } = await heardOf('/pkg/main.failing()');
    expect(commits.map(({ calls }) => calls.map(({ kind }) => kind))).toEqual([['began']]);
    // Its end answered the call: none runs on.
    expect(commits.map(({ open }) => open)).toEqual([0]);
  });

  it('is an isolated instance terminated, as the commit after the one its panic failed', async () => {
    const { commits } = await heardOf('/pkg/main.guarding()');
    const isolated = commits.filter(({ instance }) => instance !== 'g');
    expect(isolated.map(({ state, waits, open }) => [state.kind, waits, open])).toEqual([
      ['panicked', [], 0],
      ['terminated', [], 0],
    ]);
    expect(isolated.at(-1)).toMatchObject({
      parent: { kind: 'instance', name: 'g' },
      own: true,
      state: { message: 'no' },
      calls: [],
    });
  });

  it("is a context's panic, as the commit that failed, though a call heard it", async () => {
    const { commits } = await heardOf('/pkg/main.failing()');
    expect(commits.map(({ instance, own, state, waits }) => [instance, own, state, waits])).toEqual(
      [['bad', true, expect.objectContaining({ kind: 'panicked', message: 'no' }), []]],
    );
  });
});
