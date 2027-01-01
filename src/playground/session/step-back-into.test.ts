/**
 * Step back into (docs/arch/playground.md, Stepping), through a session: from a place where
 * something returned, the last place inside it, a call's, a block's, a job's or a context's, and
 * no place where nothing returned. Said of written programs line by line, and of every place of
 * programs drawn at random: from where it lands, a step out or a step over comes back.
 */

import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { onTrack } from '../history/track-stretches.ts';
import { type RanBy, ranOf } from '../protocol/ran-by.ts';
import { isPlaceBefore, type Place } from '../protocol/seen/place.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { main, session } from './stepping.test-kit.ts';
import { nested, steppedProgram } from './stepping-programs.test-kit.ts';

const testing = closedAfterEach(afterEach);

/** The lines of `nested` the tests stand on. */
const lines = { innerFirst: 5, innerLast: 6, outerLast: 9, jobLast: 13, lib: 16, block: 17 };
const afterBlock = 19;
const afterContexts = 22;
const eitherContext = /^[ab]$/u;

/** A context that delegates a job and awaits it on the line after. */
const delegated = program(
  runtimeImport,
  'live async fn noted(n: Int) -> Int:',
  '  const more = n + 1',
  '  more',
  'ista async fn order() -> Int:',
  '  const got = await runtime.delegate noted(1)',
  '  got + 2',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
);
const order: RanBy = { context: 'k' };
const delegatedLines = { notedLast: 4, afterJob: 7 };

async function ran(text: string, libraries = false) {
  const tested = session(testing, text);
  await tested.startMain();
  await tested.ended();
  const whose = (place: Place | undefined): RanBy | undefined => {
    const stream = place && tested.view.get().moments[place.moment]?.stream;
    return stream === undefined ? undefined : ranOf(stream);
  };
  /** Where a step back into from `from` stands: its line, and whose it is. */
  const backInto = async (of: RanBy, from: Place) => {
    const { place } = await tested.step('backInto', of, from, libraries);
    return { place, line: await tested.lineAt(place), of: whose(place) };
  };
  return { tested, backInto };
}

describe('a step back into, from the line after a call', () => {
  it('stands on the last line of the function that returned, never one it called', async () => {
    const { tested, backInto } = await ran(nested);
    const from = await tested.at(main, lines.lib);
    expect((await backInto(main, from)).line).toBe(`${lines.outerLast}`);
  });

  it('goes on into what that function called, a step at a time', async () => {
    const { tested, backInto } = await ran(nested);
    const last = await backInto(main, await tested.at(main, lines.lib));
    expect(last.place).toBeDefined();
    expect((await backInto(main, last.place ?? { moment: -1 })).line).toBe(`${lines.innerLast}`);
  });

  it("stands in the person's block a library ran, its code hidden", async () => {
    const { tested, backInto } = await ran(nested);
    const from = await tested.at(main, afterBlock);
    expect((await backInto(main, from)).line).toBe(`${lines.block}`);
  });

  it('comes back by a step out to where the call returned, and from there goes in again', async () => {
    const { tested, backInto } = await ran(nested);
    const inside = await tested.at(main, lines.innerLast);
    const out = await tested.step('out', main, inside);
    expect(out.place).toBeDefined();
    const again = await backInto(main, out.place ?? { moment: -1 });
    expect(again.place).toEqual(inside);
  });
});

describe('a step back into, where another lane returned', () => {
  it("stands on the last line of the job awaited, in the job's lane", async () => {
    const { tested, backInto } = await ran(delegated);
    // The context's last line is where its stream stopped: the last place of the run's that is its.
    const from = (await tested.everyPlace()).findLast(({ of }) => 'context' in of)?.place;
    expect(await tested.lineAt(from)).toBe(`${delegatedLines.afterJob}.`);
    const came = await backInto(order, from ?? { moment: -1 });
    expect(came.line).toBe(`${delegatedLines.notedLast}`);
    expect(came.of).toMatchObject({ job: { context: 'k' } });
  });

  it('stands on the last line of the context awaited, in its lane', async () => {
    const { tested, backInto } = await ran(nested);
    const from = await tested.at(main, afterContexts);
    const came = await backInto(main, from);
    // Where that context's stream stopped for good, which a place says with no step of its own.
    expect(came.line).toBe(`${lines.jobLast}.`);
    expect(came.of).toMatchObject({ context: expect.stringMatching(eitherContext) });
  });
});

describe('a step back into, where nothing returned', () => {
  it("answers no place at a function's first line: the step back is the page's to take", async () => {
    const { tested, backInto } = await ran(nested);
    const from = await tested.at(main, lines.innerFirst);
    expect((await backInto(main, from)).place).toBeUndefined();
  });

  it('answers none after a line that called nothing shown', async () => {
    const { tested, backInto } = await ran(nested);
    const from = await tested.at(main, lines.innerLast);
    expect((await backInto(main, from)).place).toBeUndefined();
  });
});

const named = (place: Place | undefined): string =>
  place === undefined ? 'nowhere' : `${place.moment}:${place.step ?? ''}`;

type Tested = Awaited<ReturnType<typeof ran>>['tested'];
type PlaceOf = Awaited<ReturnType<Tested['everyPlace']>>[number];

/** Every place of `places` a step over or a step out comes to, by its name. */
async function comeTo(tested: Tested, places: readonly PlaceOf[], libraries: boolean) {
  const came = new Set<string>();
  for (const { place, of } of places) {
    for (const way of ['over', 'out'] as const) {
      // biome-ignore lint/performance/noAwaitInLoops: one session answers each in turn.
      const { place: landed } = await tested.step(way, of, place, libraries);
      came.add(named(landed));
    }
  }
  return came;
}

/** A step back into from `from`, which stood at `inside`, a library's places shown with `libraries`. */
interface SteppedBackInto {
  readonly from: PlaceOf;
  readonly inside: Place;
  readonly libraries: boolean;
}

/**
 * Why a step back into from `from`, which stood at `inside`, did not land as it says it does;
 * none where it did. On the track stepped, a step out or over comes back, at once or by the step
 * over that goes on from the line returned to. In another context's lane no step forward leaves
 * for the one awaiting it: there it is the last line that context began, all after it being
 * where a call returned or its stream stopped.
 */
async function missed(
  tested: Tested,
  places: readonly PlaceOf[],
  { from: { place: from, of }, inside, libraries }: SteppedBackInto,
): Promise<string | undefined> {
  const streamAt = (place: Place) => tested.view.get().moments[place.moment]?.stream ?? '';
  const stream = streamAt(inside);
  const said = `${named(from)} back into ${named(inside)}`;
  if (onTrack(of)(stream)) {
    const came: string[] = [];
    for (const way of ['out', 'over'] as const) {
      // biome-ignore lint/performance/noAwaitInLoops: one session answers each in turn.
      const { place } = await tested.step(way, ranOf(stream), inside, libraries);
      const then = place && (await tested.step('over', ranOf(streamAt(place)), place, libraries));
      came.push(named(place), named(then?.place));
    }
    return came.includes(named(from)) ? undefined : `${said}: then ${came.join(', ')}`;
  }
  const after = places.filter(
    ({ place, of: whose }) =>
      onTrack(whose)(stream) && isPlaceBefore(inside, place) && isPlaceBefore(place, from),
  );
  const begins = await Promise.all(
    after.map(async ({ place }) => {
      const at = place.step;
      const { steps } = await tested.done({
        kind: 'steps',
        stream: streamAt(place),
        from: at ?? 0,
        to: at ?? -1,
      });
      return steps.some(({ kind }) => kind === 'statement' || kind === 'call');
    }),
  );
  return begins.includes(true) ? `${said}: its lane began a line after` : undefined;
}

it.each([
  { shown: "the program's own code", libraries: false },
  { shown: 'every path', libraries: true },
])(
  'lands where a step out, or a step over, comes back from, with $shown shown',
  { timeout: longTestTimeout },
  async ({ libraries }) => {
    await fc.assert(
      fc.asyncProperty(steppedProgram, async (text) => {
        const { tested } = await ran(text, libraries);
        const places = await tested.everyPlace(libraries);
        const came = await comeTo(tested, places, libraries);
        const wrong: string[] = [];
        for (const from of places.filter(({ place }) => came.has(named(place)))) {
          // biome-ignore lint/performance/noAwaitInLoops: one session answers each in turn.
          const { place } = await tested.step('backInto', from.of, from.place, libraries);
          const why = place && (await missed(tested, places, { from, inside: place, libraries }));
          if (why !== undefined) {
            wrong.push(why);
          }
        }
        expect(wrong).toEqual([]);
        tested.close();
      }),
      { numRuns: 20 },
    );
  },
);
