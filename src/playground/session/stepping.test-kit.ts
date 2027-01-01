/**
 * A session stepped as a page steps it, for the tests of what already ran (stepping.test.ts) and of
 * what a step lets run (stepping-on.test.ts): the library their programs call, and the line of
 * each place.
 *
 * The package's testing entry names it (../testing/run-kits.test-kit.ts), which is built from
 * `src` alone: the programs stepped, which the kit of `test/` spells the runtime's import of,
 * are beside it (stepping-programs.test-kit.ts).
 */

import { isOfLibrary } from '../../foundation/language/names/code-owner.ts';
import type { HostAddress } from '../../runtime/host/boundary/host-modules.ts';
import type { Site } from '../../runtime/observer/sites.ts';
import { type Stand, standStoppedOn, standsOf, statementsOf } from '../history/steps/stands.ts';
import { standStoodOn } from '../history/steps/stood-on.ts';
import type { Stepped, StepWay } from '../protocol/page-commands.ts';
import { type RanBy, ranOf, streamOf } from '../protocol/ran-by.ts';
import { everyPathShown, ownCodeShown } from '../protocol/seen/paths-shown.ts';
import type { Place } from '../protocol/seen/place.ts';
import { buildOf, linkedKit, program } from '../testing/program-build.test-kit.ts';
import type { closedAfterEach } from './record/statement-record.test-kit.ts';

type Testing = ReturnType<typeof closedAfterEach>;

const api = program(
  'fn each(count: Int, block: fn(Int) -> Int) -> Int:',
  '  const first = block(count)',
  '  first + 1',
);

/** A library's call that waits twice, one that runs a function handed to it between two waits, and one that fails. */
const slow = program(
  "from '/std/time' import * as time",
  'ista async fn twice() -> Int:',
  '  await time.delay(1h)',
  '  await time.delay(1h)',
  '  1',
  'live async fn attempt(work: sendable live async fn() -> Int) -> Int:',
  '  await time.delay(1h)',
  '  const got = await work()',
  '  await time.delay(1h)',
  '  got',
  'fn fails(count: Int) -> Int:',
  '  const more = count + 1',
  '  panic(`${more} is too many`)',
);

export const main: RanBy = { start: 'main' };
export const a: RanBy = { context: 'a' };
export const b: RanBy = { context: 'b' };

export function session(
  testing: Testing,
  text: string,
  seams = {},
  hosts: readonly HostAddress[] = [],
) {
  const made = buildOf(text, hosts, linkedKit({ api, slow }));
  if (made.kind !== 'built') {
    throw new Error(`The program did not build: ${JSON.stringify(made.diagnostics)}`);
  }
  const tested = testing(made, seams);
  const { view, done } = tested;
  /** The line `place` shows, a library's marked, and whether it is where its stream stopped. */
  const lineAt = async (place: Place | undefined): Promise<string> => {
    const moment = place && view.get().moments[place.moment];
    if (place === undefined || moment === undefined) {
      return 'nowhere';
    }
    const { stream } = moment;
    const siteAt = async (number: number) => {
      const { stack } = await done({ kind: 'variables', paths: ownCodeShown, stream, at: number });
      const { steps } = await done({ kind: 'steps', stream, from: number, to: number });
      const ended = steps[0]?.kind === 'return' ? steps[0].frame : undefined;
      const { steps: before } = await done({ kind: 'steps', stream, from: 0, to: number });
      return ended === undefined
        ? stack.find((each) => each.site !== undefined)?.site
        : standStoodOn(before)?.site;
    };
    const site = place.step === undefined ? moment.site : await siteAt(place.step);
    const whose = isOfLibrary(site?.module ?? '') ? 'kit ' : '';
    return `${whose}${site?.line ?? '-'}${place.step === undefined ? '.' : ''}`;
  };
  /** The steps of `stream` up to its step `to`. */
  const stepsTo = async (stream: string, to: number) =>
    (await done({ kind: 'steps', stream, from: 0, to })).steps;
  /**
   * The stand `place` is on, as a page reads it: a step's stand, or at a stop the stand it stopped
   * on; none where the record says no stand.
   */
  const standOf = async (place: Place | undefined): Promise<Stand | undefined> => {
    const moment = place && view.get().moments[place.moment];
    if (place === undefined || moment === undefined) {
      return undefined;
    }
    return place.step === undefined
      ? standStoppedOn(standsOf(await stepsTo(moment.stream, moment.step ?? -1)), moment.site)
      : standStoodOn(await stepsTo(moment.stream, place.step));
  };
  /** Where `place` stands: the site of its stand. */
  const standAt = async (place: Place | undefined): Promise<Site | undefined> =>
    (await standOf(place))?.site;
  /**
   * The words `site` stands on, as the program wrote them, a line break said `⏎`; of another
   * module than the program's, the module and the line.
   */
  const wordsOf = (site: Site | undefined): string => {
    if (site?.words === undefined) {
      return 'nowhere';
    }
    const { from, to } = site.words;
    if (site.module !== '/pkg/main') {
      return `${site.module}:${from.line}`;
    }
    const lines = text.split('\n').slice(from.line - 1, to.line);
    const last = lines.length - 1;
    return lines
      .map((line, index) =>
        line.slice(index === 0 ? from.column - 1 : 0, index === last ? to.column - 1 : undefined),
      )
      .map((line) => line.trim())
      .join('⏎');
  };
  const wordsAt = async (place: Place | undefined) => wordsOf(await standAt(place));
  const step = (
    way: StepWay,
    of: RanBy,
    from: Place | undefined,
    libraries = false,
  ): Promise<Stepped> =>
    done({
      kind: 'stepTo',
      way,
      of,
      paths: libraries ? everyPathShown : ownCodeShown,
      ...(from === undefined ? {} : { from }),
    });
  /** The place of the first statement `of` ran on `line`, the person's own. */
  const at = async (of: RanBy, line: number, library = false): Promise<Place> => {
    const stream = streamOf(of);
    const { steps } = await done({ kind: 'steps', stream, from: 0, to: 9999 });
    const found = statementsOf(steps).find(
      ({ site }) => site.line === line && isOfLibrary(site.module) === library,
    );
    const { moments } = view.get();
    const owner = moments.find(
      (moment) => moment?.stream === stream && (moment.step ?? -1) >= (found?.step ?? 0),
    );
    return { moment: owner?.moment ?? -1, step: found?.step ?? -1 };
  };
  /** The lines `ways` stand on, one after another from `from`. */
  const walked = async (
    ways: readonly StepWay[],
    of: RanBy,
    from: Place | undefined,
    libraries = false,
  ): Promise<string[]> => {
    const lines: string[] = [];
    let place = from;
    for (const way of ways) {
      // biome-ignore lint/performance/noAwaitInLoops: each step is from where the last one stands.
      ({ place } = await step(way, of, place, libraries));
      lines.push(await lineAt(place));
    }
    return lines;
  };
  /** The words `ways` stand on, one after another from `from`. */
  const wordsWalked = async (
    ways: readonly StepWay[],
    of: RanBy,
    from: Place | undefined,
    libraries = false,
  ): Promise<string[]> => {
    const words: string[] = [];
    let place = from;
    for (const way of ways) {
      // biome-ignore lint/performance/noAwaitInLoops: each step is from where the last one stands.
      ({ place } = await step(way, of, place, libraries));
      words.push(await wordsAt(place));
    }
    return words;
  };
  /** The place of the stand of `of` on the words `words` of the program, its first. */
  const atWords = async (of: RanBy, words: string): Promise<Place> => {
    const stream = streamOf(of);
    const stands = standsOf(await stepsTo(stream, 9999));
    const { moments } = view.get();
    for (const stand of stands) {
      const owner = moments.find(
        (moment) => moment?.stream === stream && (moment.step ?? -1) >= stand.step,
      );
      const place = { moment: owner?.moment ?? -1, step: stand.step };
      // biome-ignore lint/performance/noAwaitInLoops: the first such stand ends the search.
      if ((await wordsAt(place)) === words) {
        return place;
      }
    }
    throw new Error(`No step stands on ${words}`);
  };
  /** Every place of what ran so far, in its order, with whose it is. */
  const everyPlace = async (libraries = false) => {
    const paths = libraries ? everyPathShown : ownCodeShown;
    const { stretches } = await done({ kind: 'places', after: -1, paths });
    const { moments } = view.get();
    return stretches.flatMap((stretch) =>
      stretch.places.map((place) => ({
        place,
        of: ranOf(moments[stretch.moment]?.stream ?? ''),
      })),
    );
  };
  return {
    ...tested,
    step,
    at,
    atWords,
    everyPlace,
    standAt,
    standOf,
    lineAt,
    walked,
    wordsOf,
    wordsWalked,
  };
}

export const times = <Way>(count: number, way: Way): Way[] =>
  Array.from({ length: count }, () => way);

/** A place by its numbers, as a test says which one went wrong. */
export const placeNamed = (place: Place | undefined): string =>
  place === undefined ? 'nowhere' : `${place.moment}:${place.step ?? ''}`;

/** The run of `text` to its end, and every place of it, a library's too with `libraries`. */
export async function ranOut(testing: Testing, text: string, libraries = false) {
  const tested = session(testing, text);
  await tested.startMain();
  await tested.ended();
  return { tested, places: await tested.everyPlace(libraries) };
}
