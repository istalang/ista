/**
 * The lines from a lane to the one that started it (links.ts), over real runs and over made-up
 * chains of makers: which row a lane is tied to and at which stretch, where it is tied back, what
 * a line goes over, and that what no code made has none.
 */

import { ownCodeShown, type PathsShown, type RanBy, type Viewed } from '@istalang/ista/playground';
import {
  buildOf,
  closedAfterEach,
  linkedKit,
  program,
} from '@istalang/ista/playground/testing/run';
import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import { tiedTo } from './links.ts';
import { allShown, type Shows } from './rows-shown.ts';
import { type Timeline, timelineOf } from './timeline-model.ts';

const testing = closedAfterEach(afterEach);

/** A context that delegates a function of its own, which waits, and goes on with what it gave. */
const delegates = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'live async fn tested(region: String) -> Int:',
  '  await time.delay(1h)',
  '  1',
  'ista async fn rollout() -> Int:',
  '  const got = await runtime.delegate tested("europe")',
  '  got + 1',
  'live async fn main() -> Int:',
  '  await runtime.once("k") rollout()',
);

/** Makes a context that waits long, waits itself, then makes another and goes on with its result. */
const overAnother = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'ista async fn slow() -> Int:',
  '  await time.delay(3h)',
  '  1',
  'ista async fn soon() -> Int:',
  '  await time.delay(1h)',
  '  2',
  'live async fn main() -> Int:',
  '  const first = runtime.once("first") slow()',
  '  await time.delay(1m)',
  '  const second = await runtime.once("second") soon()',
  '  second + await first',
);

/** Makes a context and never awaits it. */
const neverAwaited = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'ista async fn soon() -> Int:',
  '  await time.delay(1h)',
  '  2',
  'live async fn main() -> Int:',
  '  const made = runtime.once("made") soon()',
  '  await time.delay(2h)',
  '  1',
);

/** A context with two jobs alive at once, each making a context of its own. */
const twoMakers = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'ista async fn leaf() -> Int:',
  '  await time.delay(1h)',
  '  1',
  'live async fn one() -> Int:',
  '  await time.delay(1m)',
  '  await runtime.once("xa") leaf()',
  'live async fn two() -> Int:',
  '  await time.delay(2m)',
  '  await runtime.once("xb") leaf()',
  'ista async fn pair() -> Int:',
  '  const first = runtime.delegate one()',
  '  const second = runtime.delegate two()',
  '  await first + await second',
  'live async fn main() -> Int:',
  '  await runtime.once("k") pair()',
);

/** A job that makes a context, keeps it, waits for something else, and only then awaits it. */
const keptThenAwaited = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'ista async fn deep(n: Int) -> Int:',
  '  await time.delay(5s)',
  '  n',
  'live async fn child(n: Int) -> Int:',
  '  const kept = runtime.once("deep") deep(n)',
  '  await time.delay(1s)',
  '  await kept',
  'ista async fn holds(n: Int) -> Int:',
  '  await runtime.delegate child(n)',
  'live async fn main() -> Int:',
  '  await runtime.once("k") holds(1)',
);

/** A context whose job has returned long before it awaits its result. */
const readyBefore = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'live async fn quick(n: Int) -> Int:',
  '  n',
  'ista async fn late() -> Int:',
  '  const ready = runtime.delegate quick(1)',
  '  await time.delay(1m)',
  '  await ready',
  'live async fn main() -> Int:',
  '  await runtime.once("k") late()',
);

/** A library whose context has a job make another context, which runs what it was handed. */
const kit = program(
  "from '/std/runtime' import * as runtime",
  'live async fn makes(work: sendable ista async fn() -> Int) -> Int:',
  '  await runtime.once("inner") work()',
  'ista async fn handsOn(esc work: sendable ista async fn() -> Int) -> Int:',
  '  await runtime.delegate makes(work)',
);

/** Has a context of the library's make one that runs a function of its own. */
const throughLibrary = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  "from '/lib/kit/kit' import handsOn",
  'ista async fn own() -> Int:',
  '  await time.delay(1h)',
  '  7',
  'live async fn main() -> Int:',
  '  await runtime.once("outer") handsOn(own)',
);

const libraryShown: PathsShown = { shown: ['/lib', '/pkg'], hidden: [] };

/** A line in words: what it is, the lane's row and the row it is tied to, and the rows it goes over. */
const said = ({ tracks, links }: Timeline): readonly string[] => {
  const key = (row: number) => tracks[row]?.node.key ?? '?';
  return links.map(({ kind, lane, parent, over }) =>
    [kind, key(lane.row), kind === 'started' ? 'by' : 'to', key(parent.row), ...over.map(key)].join(
      ' ',
    ),
  );
};

/** The stream whose stretch is at each end of every line: the lane's, then the row's it is tied to. */
const ends = ({ links, layout }: Timeline): readonly (readonly (string | undefined)[])[] =>
  links.map(({ lane, parent }) => [
    layout.stretches[lane.column]?.stream,
    layout.stretches[parent.column]?.stream,
  ]);

/** The timeline of `source`, its `main` or `start` run to the end, or until `stands`. */
async function laidOut(
  source: string,
  shows: Shows = allShown,
  { start, stands }: { start?: string; stands?: (told: Viewed) => boolean } = {},
): Promise<Timeline> {
  const made = buildOf(source, [], linkedKit({ kit }));
  if (made.kind !== 'built') {
    throw new Error(`The program did not build: ${JSON.stringify(made.diagnostics)}`);
  }
  const session = testing(made);
  if (start === undefined) {
    await session.startMain();
  } else {
    const { build } = await session.until('a build', (told) => told.build?.taken !== undefined);
    const main = build?.taken?.main ?? '';
    await session.done({
      kind: 'start',
      function: main.replace('main()', `${start}()`),
      arguments: '[]',
    });
  }
  const viewed = await (stands === undefined ? session.ended() : session.until('it', stands));
  return timelineOf(viewed, new Map(), shows);
}

describe('the lines of the timeline', () => {
  it('tie a context to the start that made it and a job to its context, and each back where that one went on', async () => {
    const timeline = await laidOut(delegates);
    expect(said(timeline)).toEqual([
      'started context:k by start:main',
      'started lane:k:0 by context:k',
      'returned lane:k:0 to context:k',
      'returned context:k to start:main',
    ]);
    // A lane begins at its own first stretch, by the last its maker ran before it; and back from
    // its own end to the stretch of its maker that went on.
    expect(ends(timeline)).toEqual([
      ['context:k', 'start:main'],
      ['job:0:0:k', 'context:k'],
      ['job:0:0:k', 'context:k'],
      ['context:k', 'start:main'],
    ]);
    const [made, delegated, gaveBack, wentOn] = timeline.links;
    expect(made?.parent.column).toBeLessThan(made?.lane.column ?? -1);
    expect(delegated?.parent.column).toBeLessThan(delegated?.lane.column ?? -1);
    expect(gaveBack?.lane.column).toBeLessThan(gaveBack?.parent.column ?? -1);
    expect(wentOn?.lane.column).toBeLessThan(wentOn?.parent.column ?? -1);
  });

  it('go over a row that lives where they pass, and over none that has not begun', async () => {
    const timeline = await laidOut(overAnother);
    expect(timeline.tracks.map(({ node }) => node.key)).toEqual([
      'start:main',
      'context:first',
      'context:second',
    ]);
    expect(said(timeline)).toEqual([
      'started context:first by start:main',
      // Made while the first waits: down over it, and back up over it.
      'started context:second by start:main context:first',
      'returned context:second to start:main context:first',
      'returned context:first to start:main',
    ]);
  });

  it('tie what each of two jobs alive at once made to that job, and back to it', async () => {
    const lines = said(await laidOut(twoMakers));
    expect(lines).toEqual(
      expect.arrayContaining([
        // Each down from its own job, over what lives between, and back to it.
        'started context:xa by lane:k:0 lane:k:1',
        'started context:xb by lane:k:1 context:xa',
        'returned context:xa to lane:k:0 lane:k:1',
        'returned context:xb to lane:k:1',
      ]),
    );
    expect(lines.filter((line) => line.includes('context:x'))).toHaveLength(4);
  });

  it('tie a context a job made, kept and awaited only later to that job, and back to it', async () => {
    expect(said(await laidOut(keptThenAwaited))).toEqual(
      expect.arrayContaining([
        'started context:deep by lane:k:0',
        'returned context:deep to lane:k:0',
      ]),
    );
  });

  it('have no line back from a result ready before its maker awaits it', async () => {
    // An await that finds its result ready stands on nothing, and nothing told says it went on.
    expect(said(await laidOut(readyBefore))).toEqual([
      'started context:k by start:main',
      'started lane:k:0 by context:k',
      'returned context:k to start:main',
    ]);
  });

  it('have no line back from what its maker never awaits', async () => {
    expect(said(await laidOut(neverAwaited))).toEqual(['started context:made by start:main']);
  });

  it('give what was started on its own no line, at the top of the list, and tie what it makes to it', async () => {
    const timeline = await laidOut(delegates, allShown, { start: 'rollout' });
    const [own] = timeline.tracks;
    expect(own?.node).toMatchObject({ depth: 0, isStart: false });
    const key = own?.node.key ?? '';
    const lane = key.replace('context:', 'lane:');
    expect(said(timeline)).toEqual([`started ${lane}:0 by ${key}`, `returned ${lane}:0 to ${key}`]);
  });

  it('tie a row with nothing drawn yet to its maker, at the present', async () => {
    // The library's context waits, none of its work shown: its row is at the present.
    const { tracks, links, now } = await laidOut(
      throughLibrary,
      { hideReturned: false, paths: ownCodeShown },
      {
        stands: ({ moments }) =>
          moments.some(({ stream, what }) => stream === 'context:inner' && what.kind === 'saved'),
      },
    );
    const outer = tracks.findIndex(({ node }) => node.key === 'context:outer');
    expect(links).toContainEqual(
      expect.objectContaining({ kind: 'started', lane: { row: outer, column: now } }),
    );
  });

  it('tie a lane to the nearest row with a stretch drawn, where a path hides what its maker ran', async () => {
    const all = await laidOut(throughLibrary, { hideReturned: false, paths: libraryShown });
    expect(said(all)).toContain('started context:inner by lane:outer:0');
    const own = await laidOut(throughLibrary, { hideReturned: false, paths: ownCodeShown });
    // Of the library's context only its end is drawn, after the one its job made began.
    expect(own.layout.stretches.map(({ stream }) => stream)).toEqual([
      'start:main',
      'context:inner',
      'context:inner',
      'context:outer',
      'start:main',
    ]);
    expect(said(own)).toEqual([
      'started context:outer by start:main',
      'started context:inner by start:main',
      // The job that awaited the inner one is not drawn: no line back from it.
      'returned context:outer to start:main',
    ]);
  });
});

/** A chain of contexts, each made by the one before it, under a start; some with something drawn. */
const chains = fc.integer({ min: 1, max: 6 }).chain((length) =>
  fc.record({
    length: fc.constant(length),
    /** Which of the start and the contexts have something drawn: the start is 0. */
    drawn: fc.array(fc.boolean(), { minLength: length + 1, maxLength: length + 1 }),
  }),
);

const member = (at: number): RanBy => (at === 0 ? { start: 'main' } : { context: `c${at}` });
const placeOf = (ran: RanBy): number => ('context' in ran ? Number(ran.context.slice(1)) : 0);

describe('what a lane is tied to', () => {
  it('is its nearest maker with something drawn, and none where none has', () => {
    fc.assert(
      fc.property(chains, ({ length, drawn }) => {
        const tied = tiedTo(
          member(length),
          (by) => (drawn[placeOf(by)] === true ? placeOf(by) : undefined),
          (ran) => (placeOf(ran) === 0 ? undefined : member(placeOf(ran) - 1)),
        );
        const nearest = drawn.slice(0, length).lastIndexOf(true);
        expect(tied).toBe(nearest < 0 ? undefined : nearest);
      }),
    );
  });

  it('is none where the makers told so far go round', () => {
    const other = (ran: RanBy): RanBy => member(placeOf(ran) === 1 ? 2 : 1);
    expect(tiedTo(member(1), () => undefined, other)).toBeUndefined();
  });
});
