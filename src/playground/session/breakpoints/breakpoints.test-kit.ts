/**
 * A run played from one breakpoint to the next, for the tests of where it stops (breakpoints.test.ts)
 * and of what a line's stop is (line-stops.test.ts).
 */

import type { Place } from '../../protocol/seen/place.ts';
import type { session as stepped } from '../stepping.test-kit.ts';

const module = '/pkg/main';

export type Session = ReturnType<typeof stepped>;

/** Has `tested`'s run stop at `lines` of the program, or of the module `of`. */
export const stopAt = ({ done }: Pick<Session, 'done'>, lines: readonly number[], of = module) =>
  done({
    kind: 'breakpoints',
    at: lines.map((line) => ({ module: of, line, on: true })),
    on: true,
  });

/** The place of the hit numbered `count`, once told. */
export const hitOf = async (
  { until, view }: Pick<Session, 'until' | 'view'>,
  isIt: () => boolean,
) => {
  await until('a breakpoint to be come to', ({ hit }) => hit !== undefined && isIt());
  return view.get().hit;
};

/** The lines the run stops at, played on from each to the next, until it goes on past them all. */
export async function stops(tested: Session): Promise<string[]> {
  const { done, view, lineAt, until } = tested;
  const lines: string[] = [];
  let place: Place | undefined = await hitOf(tested, () => true);
  while (place !== undefined) {
    const last: Place = place;
    // biome-ignore lint/performance/noAwaitInLoops: each is played on to from the last.
    lines.push(`${view.get().moments[last.moment]?.stream} ${await lineAt(last)}`);
    await done({ kind: 'play', from: last });
    const { hit } = await until(
      'the next breakpoint, or the end',
      ({ hit: now, run }) => (now !== undefined && now !== last) || run?.life === 'ended',
    );
    place = hit === last ? undefined : hit;
  }
  return lines;
}
