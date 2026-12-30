/**
 * A replay walked a line at a time: where Back and Forward of the timeline lead, by what the
 * session keeps of the record (docs/arch/playground.md, The record).
 *
 * - **A replay stands on stops, never on every step** (`isStop`): the record also numbers a call
 *   beginning and a frame ending, a library's included, and a press that lands on one changes
 *   nothing a person sees. So one press is one line of the person's code.
 * - **The stops around are asked for ahead of a press, a stretch at a time:** the page holds no
 *   steps, and a library may run any number of calls between two lines. So a press moves at once,
 *   and Back is disabled where no earlier line is kept.
 * - Back begins a replay at the last stop kept; Forward past the last one leaves it.
 */

import { type RecordedStep, streamOf, type Viewed } from '@istalang/ista/playground';
import { useAsked } from '../../kit/session/use-asked.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { type Replay, recordOf } from '../../view/replay.ts';

/** Whether a replay stands on `step`: a statement of the person's code, which has a line. */
export const isStop = (step: RecordedStep): boolean => step.kind === 'statement';

/** How many steps are read at a time while looking for a stop. */
const stretch = 200;

type Asking = Pick<BaseSession, 'command' | 'viewed'>;

/**
 * The stop nearest `from` in the stream of `replay`, `from` itself included, going forward or
 * back through what its record holds; none where none is left that way.
 */
async function nearestStop(
  { command, viewed }: Asking,
  replay: Pick<Replay, 'ran'>,
  from: number,
  toward: 'back' | 'forward',
): Promise<number | undefined> {
  const record = recordOf(viewed, replay.ran);
  const stream = streamOf(replay.ran);
  const forward = toward === 'forward';
  let edge = from;
  while (record !== undefined && edge >= record.first && edge <= record.last) {
    const low = forward ? edge : Math.max(record.first, edge - stretch + 1);
    const high = forward ? Math.min(record.last, edge + stretch - 1) : edge;
    // biome-ignore lint/performance/noAwaitInLoops: a stretch is read only where the one before held no stop.
    const answer = await command({ kind: 'steps', stream, from: low, to: high });
    const stops = answer.kind === 'done' ? answer.result.steps.filter(isStop) : [];
    const found = forward ? stops[0] : stops.at(-1);
    if (found !== undefined || answer.kind !== 'done') {
      return found?.step;
    }
    edge = forward ? high + 1 : low - 1;
  }
  return undefined;
}

/** The stream Back walks: the replay's, else what is selected, while its run and a record are kept. */
function walked(
  viewed: Viewed,
  replay: Replay | undefined,
): Pick<Replay, 'run' | 'ran'> | undefined {
  const ran = replay?.ran ?? viewed.selection;
  const run = viewed.run?.run;
  return ran === undefined || run === undefined || recordOf(viewed, ran) === undefined
    ? undefined
    : { run, ran };
}

/** Where Back and Forward lead from where the page stands; neither where there is no such stop. */
export interface Stops {
  /** The stop before the replay's, or the last of what is selected. */
  readonly back: Replay | undefined;
  /** The stop after the replay's; none once it stands on the last, where Forward leaves it. */
  readonly forward: Replay | undefined;
}

async function stopsAround(session: Asking, replay: Replay | undefined): Promise<Stops> {
  const of = walked(session.viewed, replay);
  const last = of && recordOf(session.viewed, of.ran)?.last;
  if (of === undefined || last === undefined) {
    return { back: undefined, forward: undefined };
  }
  const at = (step: number | undefined) => (step === undefined ? undefined : { ...of, step });
  const [back, forward] = await Promise.all([
    nearestStop(session, of, replay === undefined ? last : replay.step - 1, 'back'),
    replay === undefined ? undefined : nearestStop(session, of, replay.step + 1, 'forward'),
  ]);
  return { back: at(back), forward: at(forward) };
}

/**
 * The stops around where the page stands, asked ahead of a press: so Back is no button where no
 * earlier line is kept, and a press moves at once. Undefined while they are asked: nothing is
 * known of either way yet, which is not the same as no stop that way.
 */
export function useStops(session: Asking, replay: Replay | undefined): Stops | undefined {
  const { viewed } = session;
  const of = walked(viewed, replay);
  const record = of && recordOf(viewed, of.ran);
  // A live record grows: the last line of what is selected is asked again as it does.
  const key =
    of === undefined || record === undefined
      ? undefined
      : `${of.run}:${streamOf(of.ran)}:${replay?.step ?? 'live'}:${record.first}:${record.last}`;
  return useAsked(key, () => stopsAround(session, replay));
}
