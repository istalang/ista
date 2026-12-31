/**
 * What the timeline draws by the paths asked to be seen, over a real run: a context of a library's
 * function has no row and no column until its path is ticked, the line of what awaited it goes on
 * over the wait, and what is selected is drawn whatever its path.
 */

import {
  ownCodeShown,
  type PathsShown,
  stretchesOf,
  type Viewed,
  withPath,
} from '@istalang/ista/playground';
import {
  buildOf,
  closedAfterEach,
  linkedKit,
  program,
} from '@istalang/ista/playground/testing/run';
import { afterEach, describe, expect, it } from 'vitest';
import { allShown } from './rows-shown.ts';
import { timelineOf } from './timeline-model.ts';

const testing = closedAfterEach(afterEach);

/** A library's function that waits twice, the clock moving each time. */
const slow = program(
  "from '/std/time' import * as time",
  'ista async fn twice() -> Int:',
  '  await time.delay(1h)',
  '  await time.delay(1h)',
  '  1',
);

/** Awaits a context of the library's, then one of its own. */
const source = program(
  "from '/std/runtime' import * as runtime",
  "from '/lib/kit/slow' import twice",
  'ista async fn own(count: Int) -> Int:',
  '  count',
  'live async fn main() -> Int:',
  '  const waited = await runtime.once("theirs") twice()',
  '  const counted = await runtime.once("ours") own(waited)',
  '  waited + counted',
);

async function ran(): Promise<Viewed> {
  const made = buildOf(source, [], linkedKit({ slow }));
  if (made.kind !== 'built') {
    throw new Error(`The program did not build: ${JSON.stringify(made.diagnostics)}`);
  }
  const session = testing(made);
  await session.startMain();
  return session.ended();
}

const drawnBy = (viewed: Viewed, paths: PathsShown) => {
  const { tracks, layout, now } = timelineOf(viewed, new Map(), { hideReturned: false, paths });
  return {
    rows: tracks.map(({ node }) => node.key),
    past: now,
    streams: layout.stretches.map(({ stream }) => stream),
    main: tracks.find(({ node }) => node.isStart)?.ran ?? [],
  };
};

describe('the timeline, by the paths shown', () => {
  it('draws everything where every path is shown', async () => {
    const viewed = await ran();
    const { tracks, now } = timelineOf(viewed, new Map(), allShown);
    expect(tracks.map(({ node }) => node.key)).toEqual([
      'start:main',
      'context:theirs',
      'context:ours',
    ]);
    expect(now).toBe(stretchesOf(viewed.moments).length);
  });

  it('gives what a hidden path ran no row and no column, and closes up what is left', async () => {
    const viewed = await ran();
    const all = drawnBy(viewed, withPath(ownCodeShown, '/lib', true));
    const own = drawnBy(viewed, ownCodeShown);
    expect(own.rows).toEqual(['start:main', 'context:ours']);
    expect(own.streams).not.toContain('context:theirs');
    const theirs = all.streams.filter((stream) => stream === 'context:theirs').length;
    expect(theirs).toBeGreaterThan(1);
    expect(own.past).toBe(all.past - theirs);
    // Every column left is one some row drew in: none stands empty.
    expect(own.streams.every((stream) => own.rows.includes(stream))).toBe(true);
  });

  it('runs the line of what awaited a hidden context on over the wait, and breaks it at one shown', async () => {
    const viewed = await ran();
    // Shown, each context awaited breaks the line: its work is on its own track.
    expect(drawnBy(viewed, withPath(ownCodeShown, '/lib', true)).main).toHaveLength(3);
    const { main } = drawnBy(viewed, ownCodeShown);
    expect(main).toHaveLength(2);
    // One piece from its beginning to its await of its own context, though two hours went by.
    expect(main[0]).toEqual({ from: 0, to: 1 });
  });

  it('draws what is selected whatever its path', async () => {
    const viewed = await ran();
    const selected = drawnBy({ ...viewed, selection: { context: 'theirs' } }, ownCodeShown);
    expect(selected.rows).toContain('context:theirs');
    expect(selected.streams).toContain('context:theirs');
  });
});
