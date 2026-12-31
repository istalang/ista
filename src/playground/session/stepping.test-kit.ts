/**
 * A session stepped as a page steps it, for the tests of what already ran (stepping.test.ts) and of
 * what a step lets run (stepping-on.test.ts): the program they step, and the line of each place.
 */

import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { isOfLibrary } from '../../foundation/language/names/code-owner.ts';
import type { HostAddress } from '../../runtime/host/boundary/host-modules.ts';
import { lineStoodOn, linesOf } from '../history/lines.ts';
import type { Stepped, StepWay } from '../protocol/page-commands.ts';
import { type RanBy, streamOf } from '../protocol/ran-by.ts';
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

/** A library's call that waits twice. */
const slow = program(
  "from '/std/time' import * as time",
  'ista async fn twice() -> Int:',
  '  await time.delay(1h)',
  '  await time.delay(1h)',
  '  1',
);

/** Nested calls of the person's, a library's call given a block of theirs, and two contexts. */
const nested = program(
  runtimeImport,
  "from '/std/time' import * as time",
  "from '/lib/kit/api' import each",
  'fn inner(n: Int) -> Int:',
  '  const twice = n * 2',
  '  twice',
  'fn outer(n: Int) -> Int:',
  '  const got = inner(n)',
  '  got + 1',
  'ista async fn job(n: Int) -> Int:',
  '  const start = outer(n)',
  '  await time.delay(1h)',
  '  start + 1',
  'live async fn main() -> Int:',
  '  const made = outer(1)',
  '  const lib = each(made) {',
  '    it + 1',
  '  }',
  '  const a = runtime.once("a") job(lib)',
  '  const b = runtime.once("b") job(2)',
  '  const both = await a + await b',
  '  both',
);

export const main: RanBy = { start: 'main' };
export const a: RanBy = { context: 'a' };
export const b: RanBy = { context: 'b' };

export function session(
  testing: Testing,
  text = nested,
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
        : lineStoodOn(before)?.site;
    };
    const site = place.step === undefined ? moment.site : await siteAt(place.step);
    const whose = isOfLibrary(site?.module ?? '') ? 'kit ' : '';
    return `${whose}${site?.line ?? '-'}${place.step === undefined ? '.' : ''}`;
  };
  const step = (
    way: StepWay | 'context',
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
    const found = linesOf(steps).find(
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
  return { ...tested, step, at, lineAt, walked };
}

export const times = <Way>(count: number, way: Way): Way[] =>
  Array.from({ length: count }, () => way);
