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
import { standsShown } from '../history/steps/stands.ts';
import { type RanBy, ranOf } from '../protocol/ran-by.ts';
import { everyPathShown, ownCodeShown } from '../protocol/seen/paths-shown.ts';
import { isPlaceBefore, type Place } from '../protocol/seen/place.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { isOver } from './run/streams-kept.ts';
import { main, placeNamed, ranOut } from './stepping.test-kit.ts';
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
const delegatedLines = { delegates: 6, afterJob: 7 };

async function ran(text: string, libraries = false) {
  const { tested, places } = await ranOut(testing, text, libraries);
  const whose = (place: Place | undefined): RanBy | undefined => {
    const stream = place && tested.view.get().moments[place.moment]?.stream;
    return stream === undefined ? undefined : ranOf(stream);
  };
  /** Where a step back into from `from` stands: its line, and whose it is. */
  const backInto = async (of: RanBy, from: Place) => {
    const { place } = await tested.step('backInto', of, from, libraries);
    return { place, line: await tested.lineAt(place), of: whose(place) };
  };
  return { tested, places, backInto };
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
  it("stands on the last place of the job awaited, its return, in the job's lane", async () => {
    const { tested, backInto } = await ran(delegated);
    // The context's last line is where its stream stopped: the last place of the run's that is its.
    const from = (await tested.everyPlace()).findLast(({ of }) => 'context' in of)?.place;
    expect(await tested.lineAt(from)).toBe(`${delegatedLines.afterJob}.`);
    const came = await backInto(order, from ?? { moment: -1 });
    // Where the job's stream stopped for good: on the line that delegated it, which it ran from.
    expect(came.line).toBe(`${delegatedLines.delegates}.`);
    expect(came.of).toMatchObject({ job: { context: 'k' } });
  });

  it.each(['over', 'out'] as const)(
    "comes back by a step %s from the job's end to the line woken by it",
    async (way) => {
      const { tested, places, backInto } = await ran(delegated);
      const { moments } = tested.view.get();
      // The line that awaited the job, as its answer woke it.
      const woken = places.find(
        ({ place }) => moments[place.moment]?.what.kind === 'answered',
      )?.place;
      const came = await backInto(order, woken ?? { moment: -1 });
      expect(came.of).toMatchObject({ job: { context: 'k' } });
      const again = await tested.step(way, came.of ?? order, came.place);
      expect(placeNamed(again.place)).toBe(placeNamed(woken));
    },
  );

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

type Tested = Awaited<ReturnType<typeof ran>>['tested'];
type PlaceOf = Awaited<ReturnType<typeof ran>>['places'][number];

/** A step back into from `from`, which stood at `inside`, a library's places shown with `libraries`. */
interface SteppedBackInto {
  readonly from: PlaceOf;
  readonly inside: Place;
  readonly libraries: boolean;
}

/**
 * Why a step back into from `from`, which stood at `inside`, is not inside what returned there;
 * none where it is. In the stream stepped, a call's: a step out of it comes back to the line
 * stood on, or to the line its function ran before. In another lane, a job's or a context's:
 * that lane had ended by then, and it is the lane's last place.
 */
async function missed(
  tested: Tested,
  places: readonly PlaceOf[],
  { from: { place: from }, inside, libraries }: SteppedBackInto,
): Promise<string | undefined> {
  const { moments } = tested.view.get();
  const streamAt = (place: Place) => moments[place.moment]?.stream ?? '';
  const stream = streamAt(inside);
  const said = `${placeNamed(from)} back into ${placeNamed(inside)}`;
  if (stream === streamAt(from)) {
    const { place: out } = await tested.step('out', ranOf(stream), inside, libraries);
    const [back, stood] = [await tested.standOf(out), await tested.standOf(from)];
    if (back === undefined || stood === undefined || back.frame !== stood.frame) {
      return `${said}: out of it is ${placeNamed(out)}, in another function than stood in`;
    }
    const { steps } = await tested.done({ kind: 'steps', stream, from: 0, to: stood.step });
    const between = standsShown(steps, libraries ? everyPathShown : ownCodeShown).filter(
      ({ step, frame }) => frame === stood.frame && step > back.step && step < stood.step,
    );
    return between.length === 0
      ? undefined
      : `${said}: out of it is ${between.length + 1} lines back`;
  }
  const last = moments.findLast((each) => each.stream === stream && each.moment < from.moment);
  if (last === undefined || !isOver(last.stood)) {
    return `${said}: that lane had not ended, it stood ${last?.stood.state}`;
  }
  const after = places.filter(
    ({ place }) =>
      streamAt(place) === stream && isPlaceBefore(inside, place) && isPlaceBefore(place, from),
  );
  return after.length === 0 ? undefined : `${said}: its lane has ${after.length} places after`;
}

/**
 * Why a step out from `from`, then a step back into, then a step out is not the place the first
 * came to; none where it is, or where the first is out of no call onto a line: it came to another
 * stream, or into a function that has no line to return to (a struct's defaults run in one).
 */
async function notBackIn(
  tested: Tested,
  { place, of }: PlaceOf,
  libraries: boolean,
): Promise<string | undefined> {
  const { moments } = tested.view.get();
  const streamAt = (at: Place | undefined) => moments[at?.moment ?? -1]?.stream;
  const stream = streamAt(place) ?? '';
  const { place: out } = await tested.step('out', of, place, libraries);
  if (out?.step === undefined || streamAt(out) !== stream) {
    return undefined;
  }
  const { steps } = await tested.done({ kind: 'steps', stream, from: 0, to: out.step });
  const last = steps.at(-1);
  const called = steps.find(({ kind, frame }) => kind === 'call' && frame === last?.frame);
  const waits = called?.kind === 'call' ? called.parent : undefined;
  if (last?.kind !== 'return' || (await tested.standOf(out))?.frame !== waits) {
    return undefined;
  }
  const into = await tested.step('backInto', of, out, libraries);
  const again = into.place && (await tested.step('out', of, into.place, libraries));
  // In another lane where one returned after the call's last line: what `missed` says of it.
  const isBackIn =
    into.place !== undefined &&
    (streamAt(into.place) !== stream || placeNamed(again?.place) === placeNamed(out));
  return isBackIn
    ? undefined
    : `${placeNamed(place)} out ${placeNamed(out)} back into ${placeNamed(into.place)} out ${placeNamed(again?.place)}`;
}

describe.each([
  { shown: "the program's own code", libraries: false },
  { shown: 'every path', libraries: true },
])('a step back into, from every place of any run, with $shown shown', ({ libraries }) => {
  it('stands inside what returned there: a call a step comes back from, or a lane that ended', {
    timeout: longTestTimeout,
  }, async () => {
    await fc.assert(
      fc.asyncProperty(steppedProgram, async (text) => {
        const { tested, places } = await ran(text, libraries);
        const wrong: string[] = [];
        for (const from of places) {
          // biome-ignore lint/performance/noAwaitInLoops: one session answers each in turn.
          const { place } = await tested.step('backInto', from.of, from.place, libraries);
          const why = place && (await missed(tested, places, { from, inside: place, libraries }));
          wrong.push(...(why === undefined ? [] : [why]));
        }
        expect(wrong).toEqual([]);
        tested.close();
      }),
      { numRuns: 20 },
    );
  });

  it('goes back in wherever a step out came from: out, back into, out is the same place', {
    timeout: longTestTimeout,
  }, async () => {
    await fc.assert(
      fc.asyncProperty(steppedProgram, async (text) => {
        const { tested, places } = await ran(text, libraries);
        const wrong: string[] = [];
        for (const from of places) {
          // biome-ignore lint/performance/noAwaitInLoops: one session answers each in turn.
          const why = await notBackIn(tested, from, libraries);
          wrong.push(...(why === undefined ? [] : [why]));
        }
        expect(wrong).toEqual([]);
        tested.close();
      }),
      { numRuns: 20 },
    );
  });
});
