/**
 * Breakpoints through a session (docs/arch/playground.md, Breakpoints), as a page sets them and
 * plays from one to the next: where the run stops, and where it is said to stand.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import type { Place } from '../../protocol/page-commands.ts';
import { buildOf, program } from '../../testing/fixture.test-kit.ts';
import { closedAfterEach } from '../record/statement-record.test-kit.ts';
import { session as stepped } from '../stepping.test-kit.ts';

const testing = closedAfterEach();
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
    expect(await stops(tested)).toEqual(['context:a 13.', 'context:b 13.']);
    expect(tested.view.get().run?.end).toEqual({ how: 'finished' });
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

  it('passes one switched off, and all with them switched off', async () => {
    const tested = stepped(testing, looping);
    const at = [
      { module, line: 2, on: false },
      { module, line: 5, on: true },
    ];
    await tested.done({ kind: 'breakpoints', at, on: true });
    await tested.startMain();
    expect(await stops(tested)).toEqual(['start:main 5.']);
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

/** The build of `text`, its file with it as a shell gives one. */
const withFiles = (text: string) => ({
  ...buildOf(text),
  files: [{ path: 'main.ista', module, digest: text, text }],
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
    tested.session.made(withFiles(program(...text)));
    await stopAt(tested, [5]);
    tested.session.made(
      withFiles(program(...text.slice(0, 3), '  const zero = 0', ...text.slice(3))),
    );
    expect(lines(tested)).toEqual([6]);
    await tested.startMain();
    expect(await stops(tested)).toEqual(['start:main 6.']);
  });

  it('are stopped at where they are in the older build that still runs', async () => {
    const tested = stepped(testing);
    await stopAt(tested, [13]);
    await tested.done({ kind: 'pause' });
    await tested.startMain();
    await tested.contextIs('b', 'waiting');
    const { view, session } = tested;
    session.made(withFiles(program('# A line above.', ...text)));
    expect(view.get().build?.offered).toBeDefined();
    await stopAt(tested, [5]);
    // Line 5 of the new text is none the old one runs still: what follows it there is.
    expect(lines(tested)).toEqual([5]);
  });
});
