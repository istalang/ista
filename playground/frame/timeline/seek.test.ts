/**
 * The timeline's line moved by hand (seek.ts) over a real run that calls into a library and waits
 * there: a drag comes to every place there is, the line drawn where it let go, and the keys go over
 * the person's own.
 */

import {
  everyPathShown,
  isOfLibrary,
  linesOf,
  ownCodeShown,
  type Place,
  type Position,
  type Site,
} from '@istalang/ista/playground';
import {
  buildOf,
  closedAfterEach,
  linkedKit,
  program,
} from '@istalang/ista/playground/testing/run';
import { afterEach, describe, expect, it } from 'vitest';
import { lineStepOf } from '../../view/history/line-stood.ts';
import type { StepsRead } from '../../view/history/steps-read.ts';
import type { PlacesHeld } from '../../view/pace/places-asked.ts';
import { laidOut, placeNear } from './model/columns.ts';
import { allShown } from './model/rows-shown.ts';
import { timelineOf } from './model/timeline-model.ts';
import { placeBy } from './seek.ts';

const testing = closedAfterEach(afterEach);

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
  /** The places held as the page holds them, a library's lines among them with `libraries`. */
  const held = async (libraries: boolean): Promise<PlacesHeld> => {
    const { stretches } = await session.done({
      kind: 'places',
      after: -1,
      paths: libraries ? everyPathShown : ownCodeShown,
    });
    return new Map(stretches.map((stretch) => [stretch.moment, stretch]));
  };
  return { viewed, siteAt, stackAt, held };
}

const named = ({ moment, step }: Place): string => `${moment}:${step ?? ''}`;

describe('a drag of the line', () => {
  it.each([false, true])(
    'comes to every place, a library’s lines among them: %s',
    async (libraries) => {
      const { viewed, held } = await ranToItsEnd();
      const places = await held(libraries);
      const { layout } = timelineOf(viewed, places, allShown);
      const met = new Set<string>();
      for (let left = 0; left <= layout.width; left += 1) {
        const near = placeNear(layout, left);
        if (near !== undefined) {
          met.add(named(near.place));
        }
      }
      const all = [...places.values()].flatMap((stretch) => stretch.places).map(named);
      expect(all.length).toBeGreaterThan(libraries ? 25 : 10);
      expect(all.filter((place) => !met.has(place))).toEqual([]);
    },
  );

  it('leaves the line where it let go, at the very place it came to', async () => {
    const { viewed, held } = await ranToItsEnd();
    const places = await held(true);
    const { layout } = timelineOf(viewed, places, allShown);
    const run = viewed.run?.run ?? 0;
    for (const { place, left } of layout.places.slice(0, -1)) {
      const { line } = timelineOf({ ...viewed, position: { ...place, run } }, places, allShown);
      expect({ place: named(place), left: line.left }).toEqual({ place: named(place), left });
      expect(placeNear(layout, left)?.place).toEqual(place);
    }
    // The newest is the present, where the line stands with no place looked at.
    expect(layout.places.at(-1)?.left).toBe(timelineOf(viewed, places, allShown).line.left);
  });
});

describe('the right end', () => {
  it('is the present, whatever moment the run is at', async () => {
    const { viewed, held } = await ranToItsEnd();
    const places = await held(false);
    for (let heard = 1; heard <= viewed.moments.length; heard += 1) {
      const now = { ...viewed, moments: viewed.moments.slice(0, heard) };
      const { layout, line } = timelineOf(now, places, allShown);
      expect(placeNear(layout, layout.width)).toMatchObject({
        place: { moment: heard - 1 },
        left: line.left,
      });
    }
  });
});

describe('the columns', () => {
  const column = (moment: number, steps: number) =>
    Array.from({ length: steps }, (_, step) => ({ place: { moment, step }, rank: step }));

  it('lay their places evenly, ten pixels apart, wider the more there are, up to a bound', () => {
    const many = 30;
    const loop = 5000;
    const { places, columns } = laidOut([column(0, 2), column(1, many), column(2, loop)], 0, 3);
    const lefts = places.filter((each) => each.column === 1).map(({ left }) => left);
    expect(lefts.slice(1).map((left, at) => left - (lefts[at] ?? 0))).toEqual(
      Array.from({ length: many - 1 }, () => 10),
    );
    const widths = columns.map(({ left, mark }) => mark - left);
    expect(widths).toEqual([42, 10 * (many - 1), 640]);
  });
});

describe('the keys', () => {
  it('go over every place both ways, but a stop in a library with its lines not asked for', async () => {
    const { viewed, held, siteAt } = await ranToItsEnd();
    const run = viewed.run?.run ?? 0;
    for (const libraries of [false, true]) {
      // biome-ignore lint/performance/noAwaitInLoops: one run is read both ways, one after the other.
      const { layout } = timelineOf(viewed, await held(libraries), allShown);
      const walked = (key: 'before' | 'after', from: Position | undefined): Position[] => {
        const place = placeBy(
          { ...viewed, position: from },
          layout,
          key,
          libraries ? everyPathShown : ownCodeShown,
        );
        const isEnd = place === undefined || place.moment === viewed.moments.length - 1;
        return isEnd && place?.step === undefined
          ? []
          : [{ ...(place as Place), run }, ...walked(key, { ...(place as Place), run })];
      };
      const back = walked('before', undefined);
      const sites = await Promise.all(back.map(siteAt));
      expect(sites.some((site) => site !== undefined && isOfLibrary(site.module))).toBe(libraries);
      const first = back.at(-1);
      expect(placeBy(viewed, layout, 'first', libraries ? everyPathShown : ownCodeShown)).toEqual(
        first && {
          moment: first.moment,
          ...(first.step === undefined ? {} : { step: first.step }),
        },
      );
      expect([first, ...walked('after', first)]).toEqual(back.toReversed());
    }
  });
});

it('reads the stack at the line shown, wherever the page stands, a library’s line too', async () => {
  const { viewed, held, siteAt, stackAt } = await ranToItsEnd();
  const run = viewed.run?.run ?? 0;
  const everyMoment = viewed.moments.map(({ moment }) => ({ run, moment }));
  const gone = [...(await held(true)).values()]
    .flatMap((stretch) => stretch.places)
    .map((place) => ({ ...place, run }));
  const places = [...gone, ...everyMoment];
  const stood = places.filter(({ moment }) => viewed.moments[moment]?.step !== undefined);
  expect(viewed.moments.some(({ site }) => site !== undefined && isOfLibrary(site.module))).toBe(
    true,
  );
  const lines = await Promise.all(
    stood.map(async (place) => {
      const [line, stack] = [await siteAt(place), await stackAt(place)];
      return [`${line?.module}:${line?.line}`, `${stack?.module}:${stack?.line}`];
    }),
  );
  expect(lines.filter(([line, stack]) => line !== stack)).toEqual([]);
});
