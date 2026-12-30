/**
 * The walk over a run that calls into a library and waits there (position-walk.ts): a real
 * program linking one, run through a session, walked both ways, a library's places passed over,
 * each place read as the page reads it.
 */

import { linesOf, type Position, type Site, type Viewed } from '@istalang/ista/playground';
import { expect, it } from 'vitest';
import { closedAfterEach } from '../../../src/playground/session/record/statement-record.test-kit.ts';
import { buildOf, linkedKit, program } from '../../../src/playground/testing/fixture.test-kit.ts';
import { lineStepOf } from '../../view/history/line-stood.ts';
import type { StepsRead } from '../../view/history/steps-read.ts';
import { placeAfter, placeBefore } from './position-walk.ts';

const testing = closedAfterEach();

const api = program(
  "from '/std/time' import * as time",
  'fn doubled(count: Int) -> Int:',
  '  const twice = count + count',
  '  twice',
  'async fn paused(count: Int) -> Int:',
  '  await time.delay(1s)',
  '  count',
  'ista async fn work(count: Int) -> Int:',
  '  await time.delay(1s)',
  '  count',
);

const shop = program(
  "from '/std/runtime' import * as runtime",
  "from '/lib/kit/api' import doubled, paused, work",
  'live async fn main() -> Int:',
  '  const two = [1, 1].map { doubled(it) }[0]',
  '  const got = await paused(two)',
  '  const done = await runtime.once("job") work(got)',
  '  doubled(done)',
);

async function ranToItsEnd() {
  const made = buildOf(shop, [], linkedKit({ api }));
  if (made.kind !== 'built') {
    throw new Error(`The program did not build: ${JSON.stringify(made.diagnostics)}`);
  }
  const session = testing(made);
  await session.startMain();
  const viewed = await session.ended();
  const read: StepsRead = async (stream, from, to) =>
    (await session.done({ kind: 'steps', stream, from, to })).steps;
  /** The line the page shows at `place`, by its moment's site or its own step's. */
  const siteAt = async ({ moment, step }: Position): Promise<Site | undefined> => {
    const { site, stream } = viewed.moments[moment] ?? {};
    return step === undefined ? site : linesOf(await read(stream ?? '', step, step))[0]?.site;
  };
  /** The line the stack and the values are read at, looking at `place`. */
  const stackAt = async (place: Position): Promise<Site | undefined> => {
    const at = await lineStepOf(viewed, place, read);
    const stream = viewed.moments[place.moment]?.stream ?? '';
    return at === undefined ? undefined : linesOf(await read(stream, at, at))[0]?.site;
  };
  return { viewed, read, siteAt, stackAt };
}

/** Every place from the last moment back to the first, the latest first. */
async function placesBack(viewed: Viewed, read: StepsRead): Promise<readonly Position[]> {
  const last = { run: viewed.run?.run ?? 0, moment: viewed.moments.length - 1 };
  const places: Position[] = [last];
  let place = await placeBefore(viewed, last, read);
  while (place !== undefined) {
    places.push(place);
    // biome-ignore lint/performance/noAwaitInLoops: each place is found from the one after it.
    place = await placeBefore(viewed, place, read);
  }
  return places;
}

/** Every place from the first to the last, in order. */
async function placesOn(
  viewed: Viewed,
  first: Position,
  read: StepsRead,
): Promise<readonly Position[]> {
  const places: Position[] = [];
  let place: Position | undefined = first;
  while (place !== undefined) {
    places.push(place);
    // biome-ignore lint/performance/noAwaitInLoops: each place is found from the one before it.
    place = await placeAfter(viewed, place, read);
  }
  return places;
}

const said = (site: Site | undefined, { step }: Position): string =>
  `${site?.library === true ? 'kit ' : ''}${site?.line ?? '-'}${step === undefined ? ' moment' : ''}`;

it('passes over every place in a library, its lines and what stood on them', async () => {
  const { viewed, read, siteAt } = await ranToItsEnd();
  const places = (await placesBack(viewed, read)).toReversed();
  const shown = await Promise.all(places.map(async (place) => said(await siteAt(place), place)));
  expect(shown).toEqual([
    // `main` began; its lines, the first once though its block ran twice; its await of the context, the wait inside `paused` passed over.
    '- moment',
    '4',
    '5',
    '6 moment',
    // The context began, at the block of `main` that calls the library's function: that alone.
    '- moment',
    '6',
    // `main` answered, and its return, on the line that called the library.
    '6 moment',
    '7 moment',
  ]);
  const [first] = places;
  expect(first && (await placesOn(viewed, first, read))).toEqual(places);
  expect(await placeBefore(viewed, first, read)).toBeUndefined();
});

it('goes on to the person’s own places from one in a library, either way', async () => {
  const { viewed, read, siteAt } = await ranToItsEnd();
  const inside = viewed.moments.findIndex((moment) => moment?.site?.library === true);
  const place = { run: viewed.run?.run ?? 0, moment: inside };
  const before = await placeBefore(viewed, place, read);
  const after = await placeAfter(viewed, place, read);
  expect(before && said(await siteAt(before), before)).toBe('5');
  expect(after && said(await siteAt(after), after)).toBe('6 moment');
});

it('reads the stack at the line shown, wherever the page stands, a library’s line too', async () => {
  const { viewed, read, siteAt, stackAt } = await ranToItsEnd();
  const { run } = viewed.run ?? { run: 0 };
  const everyMoment = viewed.moments.map(({ moment }) => ({ run, moment }));
  const places = [...(await placesBack(viewed, read)), ...everyMoment];
  const stood = places.filter(({ moment }) => viewed.moments[moment]?.step !== undefined);
  expect(viewed.moments.some(({ site }) => site?.library === true)).toBe(true);
  const lines = await Promise.all(
    stood.map(async (place) => {
      const [line, stack] = [await siteAt(place), await stackAt(place)];
      return [`${line?.module}:${line?.line}`, `${stack?.module}:${stack?.line}`];
    }),
  );
  expect(lines.filter(([line, stack]) => line !== stack)).toEqual([]);
});
