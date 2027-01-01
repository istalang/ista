/**
 * The lines from a lane to the one that started it (links.ts), over real runs and over made-up
 * chains of makers: which row a lane is tied to and at which stretch, where it is tied back, what
 * a line goes over, and that what no code made has none.
 */

import { ownCodeShown, type PathsShown, type RanBy, streamOf } from '@istalang/ista/playground';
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

async function laidOut(source: string, shows: Shows = allShown, start?: string): Promise<Timeline> {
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
  const viewed = await session.ended();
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

  it('have no line back from what its maker never awaits', async () => {
    expect(said(await laidOut(neverAwaited))).toEqual(['started context:made by start:main']);
  });

  it('give what was started on its own no line, at the top of the list, and tie what it makes to it', async () => {
    const timeline = await laidOut(delegates, allShown, 'rollout');
    const [own] = timeline.tracks;
    expect(own?.node).toMatchObject({ depth: 0, isStart: false });
    const key = own?.node.key ?? '';
    const lane = key.replace('context:', 'lane:');
    expect(said(timeline)).toEqual([`started ${lane}:0 by ${key}`, `returned ${lane}:0 to ${key}`]);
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
      'started context:inner by start:main',
      'started context:outer by start:main',
      // The job that awaited the inner one is not drawn: no line back from it.
      'returned context:outer to start:main',
    ]);
  });
});

/** A chain of contexts, each made by the one before it, under a start; some with rows, some stretches. */
const chains = fc.integer({ min: 1, max: 6 }).chain((length) =>
  fc.record({
    length: fc.constant(length),
    /** Which of the start and the contexts have a row: the start is 0. */
    rows: fc.array(fc.boolean(), { minLength: length + 1, maxLength: length + 1 }),
    /** Whose each stretch is, in the order they ran. */
    stretches: fc.array(fc.nat(length), { maxLength: 12 }),
  }),
);

const member = (at: number): RanBy => (at === 0 ? { start: 'main' } : { context: `c${at}` });

describe('the row a lane is tied to', () => {
  it('is the nearest maker above it with a stretch drawn, at its last', () => {
    fc.assert(
      fc.property(chains, ({ length, rows, stretches }) => {
        const before = stretches.map((of, column) => ({
          column,
          ran: member(of),
          row: rows[of] === true ? of : undefined,
        }));
        const maker = (ran: RanBy) => {
          const at = 'context' in ran ? Number(ran.context.slice(1)) : 0;
          return at === 0 ? undefined : member(at - 1);
        };
        const tied = tiedTo(member(length), before, maker);
        const drawn = before.filter(({ row }) => row !== undefined && row < length);
        const nearest = Math.max(-1, ...drawn.map(({ row }) => row ?? -1));
        expect(tied).toBe(drawn.findLast(({ row }) => row === nearest));
      }),
    );
  });

  it("is a job's context by its own stretches alone, never another job's of it", () => {
    const job = (number: number): RanBy => ({ job: { context: 'k', number, attempt: 0 } });
    const own = { ran: { context: 'k' } as RanBy, row: 1 };
    const sibling = { ran: job(0), row: 2 };
    const maker = (ran: RanBy): RanBy | undefined =>
      'job' in ran ? { context: ran.job.context } : undefined;
    expect(tiedTo(job(1), [own, sibling], maker)).toBe(own);
    // A context is tied to whichever of its maker's track ran last: the job that made it.
    const made: RanBy = { context: 'made' };
    const under = (ran: RanBy) => (streamOf(ran) === streamOf(made) ? own.ran : maker(ran));
    expect(tiedTo(made, [own, sibling], under)).toBe(sibling);
  });
});
