/**
 * The position looked at (docs/arch/playground.md, The record): one place in the run's history
 * for the whole page, or the present. The page's own, never a state of the session: nothing of it
 * is sent but the questions to the record, and the pause a look at the past begins with.
 *
 * - **A moment, and a step inside its stretch:** the steps a stop owns (stretches.ts) are looked
 *   at before the stop itself, which is its own last step. So the order of every place is the
 *   moments' order, whatever stream each is of.
 * - **Looking back pauses, and Play looks at the present again:** a program that went on while
 *   its past is read would move the clock and the calls under the person's eyes.
 * - **Selecting never moves it:** what is selected is whose stack and values are read, as they
 *   stood at the position.
 * - **Kept with its run:** a position in a run that is gone is the present.
 */

import { type RanBy, streamOf, type Viewed } from '@istalang/ista/playground';
import { usePageState } from '../../kit/page-state.ts';
import { type BaseSession, tell } from '../base-session.ts';
import type { Moment } from './stretches.ts';

/** Looking at what already ran, in the word every place names it by. */
export const REPLAY = 'Replay';

export interface Position {
  readonly run: number;
  readonly moment: number;
  /** A step its moment owns, before the moment itself; none looks at the moment. */
  readonly step?: number;
}

/** Whose stream `stream` is, among what the page holds of the run. */
export function ranOf(
  { starts, contexts }: Pick<Viewed, 'starts' | 'contexts'>,
  stream: string,
): RanBy | undefined {
  const all: RanBy[] = [
    ...[...starts.keys()].map((start) => ({ start })),
    ...[...contexts.keys()].map((context) => ({ context })),
  ];
  return all.find((ran) => streamOf(ran) === stream);
}

/** What a position looks at: its moment, whose it is, and the step of that stream it stands on. */
export interface Looked {
  readonly moment: Moment;
  readonly ran: RanBy;
  readonly step: number | undefined;
}

/** What `position` looks at; undefined for the present, or where the run holds no such moment. */
export function lookedAt(viewed: Viewed, position: Position | undefined): Looked | undefined {
  const moment = position && viewed.moments[position.moment];
  const ran = moment && ranOf(viewed, moment.stream);
  return position === undefined || moment === undefined || ran === undefined
    ? undefined
    : { moment, ran, step: position.step ?? moment.step };
}

const positionKey = 'position';

function useHeldPosition(
  viewed: Viewed,
): readonly [Position | undefined, (position: Position | undefined) => void] {
  const [held, setPosition] = usePageState<Position | undefined>(positionKey, undefined);
  const isOfRun = held !== undefined && held.run === viewed.run?.run;
  return [isOfRun && viewed.moments[held.moment] !== undefined ? held : undefined, setPosition];
}

/** The position looked at; undefined for the present. */
export function usePosition(viewed: Viewed): Position | undefined {
  return useHeldPosition(viewed)[0];
}

/**
 * The position with how it is set and left. Looking back pauses a program that plays: nothing
 * passes while what already ran is read.
 */
export function usePositionControl(session: Pick<BaseSession, 'viewed' | 'command' | 'say'>): {
  readonly position: Position | undefined;
  /** Looks at `position`. */
  readonly show: (position: Position) => void;
  /** Looks at the present again. */
  readonly leave: () => void;
} {
  const { run } = session.viewed;
  const [position, setPosition] = useHeldPosition(session.viewed);
  return {
    position,
    show: (next) => {
      if (position === undefined && run?.life === 'live' && !run.paused) {
        tell(session, { kind: 'pause' });
      }
      setPosition(next);
    },
    leave: () => setPosition(undefined),
  };
}
