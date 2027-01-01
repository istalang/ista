/**
 * No two places one after another show the same (docs/arch/playground.md, Stepping; the human's
 * ruling), through a session: a job whose whole work is a call left to a host has its answer and
 * its return as one place, the return; a stream that returned stands once on the line it
 * returned on, its save and the return of that line's last call with it; an answer followed by
 * the same line awaiting another stays two places, told apart by what is awaited; and a step
 * back from where a call returned never stands on the words it left.
 */

import { afterEach, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { type RanBy, streamOf } from '../protocol/ran-by.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { main, session } from './stepping.test-kit.ts';

const testing = closedAfterEach(afterEach);

/** A context whose job is one call left to the person, and whose last line is a call of its own code. */
const asking = program(
  runtimeImport,
  'extern live async fn ask(question: String) -> Int',
  'fn tail(n: Int) -> Int:',
  '  const more = n + 1',
  '  more',
  'ista async fn order() -> Int:',
  '  const got = await runtime.delegate ask("How many?")',
  '  tail(got)',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
);
const order: RanBy = { context: 'k' };
const job = 'job:0:0:k';

/** `asking` run to its end, the person's call answered; every place of it with what its moment is. */
async function asked() {
  const tested = session(testing, asking);
  await tested.startMain();
  await tested.leftToPerson(1);
  await tested.done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '4' } });
  await tested.ended();
  return { tested, ...(await placesOf(tested)) };
}

/** Every place of what `tested` ran, by stream: the line of each, and what happened at those that are a moment's own. */
async function placesOf(tested: ReturnType<typeof session>) {
  const { moments } = tested.view.get();
  const every = await tested.everyPlace();
  const of = (stream: string) =>
    every.filter(({ place }) => moments[place.moment]?.stream === stream);
  return {
    lines: (stream: string) => Promise.all(of(stream).map(({ place }) => tested.lineAt(place))),
    happened: (stream: string) =>
      of(stream).flatMap(({ place }) =>
        place.step === undefined ? [moments[place.moment]?.what.kind] : [],
      ),
  };
}

it("makes one place, the return, of a job's answer and its return where its whole work is a host's call", async () => {
  const { happened, lines } = await asked();
  expect(happened(job)).toEqual(['awaited', 'returned']);
  expect(await lines(job)).toEqual(['7.', '7.']);
});

it('stands once on the line a stream returned on, its save and the return of its last call with it', async () => {
  const { tested, lines } = await asked();
  // Its block, awaiting its job, answered, `tail` and its lines, then the end: none after `tail` returned.
  expect(await lines(streamOf(order))).toEqual(['10', '7.', '7.', '8', '4', '5', '8.']);
  // A step out of `tail` lands where the context ended.
  const inTail = await tested.at(order, 4);
  expect(await tested.walked(['out'], order, inTail)).toEqual(['8.']);
});

/** `main` awaits two contexts on one line, the first answered an hour before the second. */
const awaitingTwo = program(
  runtimeImport,
  "from '/std/time' import * as time",
  'ista async fn slow(hours: Int) -> Int:',
  '  await time.delay(hours * 1h)',
  '  hours',
  'live async fn main() -> Int:',
  '  const one = runtime.once("a") slow(1)',
  '  const two = runtime.once("b") slow(2)',
  '  (await one) + (await two)',
);

it('keeps an answer and the same line awaiting another as two places', async () => {
  const tested = session(testing, awaitingTwo);
  await tested.startMain();
  await tested.ended();
  const { happened } = await placesOf(tested);
  // The last answer and the return it led to, with no line between, are the one place again.
  expect(happened(streamOf(main))).toEqual(['awaited', 'answered', 'awaited', 'returned']);
});

/** A function called on a line between two of `main`'s own. */
const calling = program(
  'fn leaf(n: Int) -> Int:',
  '  const twice = n * 2',
  '  twice',
  'live async fn main() -> Int:',
  '  const first = 1',
  '  const got = leaf(first)',
  '  got + 1',
);

it('steps back from where a call returned to the line before, never to the words it left', async () => {
  const tested = session(testing, calling);
  await tested.startMain();
  await tested.ended();
  const inLeaf = await tested.at(main, 2);
  const { place: returned } = await tested.step('out', main, inLeaf);
  expect(await tested.lineAt(returned)).toBe('6');
  expect(await tested.walked(['back'], main, returned)).toEqual(['5']);
  // A step over the line, then back, is the line about to run, as ever.
  const line = await tested.at(main, 6);
  expect(await tested.walked(['over', 'back'], main, line)).toEqual(['7.', '6']);
});

/** A function called on the first line of `main`: nothing is before the stand its call returns to. */
const callingFirst = program(
  'fn leaf(n: Int) -> Int:',
  '  const twice = n * 2',
  '  twice',
  'live async fn main() -> Int:',
  '  const got = leaf(1)',
  '  got + 1',
);

it("steps back from where a start's first line's call returned to that line, nothing being before it", async () => {
  const tested = session(testing, callingFirst);
  await tested.startMain();
  await tested.ended();
  const { place: returned } = await tested.step('out', main, await tested.at(main, 2));
  expect(returned?.step).toBeDefined();
  const back = await tested.step('back', main, returned);
  expect(back.place).toBeDefined();
  expect(back.place).not.toEqual(returned);
  expect(await tested.lineAt(back.place)).toBe('5');
});
