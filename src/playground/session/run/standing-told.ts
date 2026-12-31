/**
 * How a start or a context stands by what is told of it (starts-and-contexts.ts), each a reading
 * of one telling and of nothing kept: a start's end, a context's commit, how its waits moved, and
 * the one fact of an end.
 */

import type { RecordedValue } from '../../protocol/record/record-protocol.ts';
import type {
  ContextState,
  Failure,
  StartEnd,
  WaitTold,
} from '../../protocol/runner/runner-told.ts';
import type { Ran, Stood, StoodAs, WaitHeard } from './moments.ts';

const failed = ({ message, trace }: Failure): StoodAs => ({
  state: 'failed',
  error: { message, trace },
});

/** `ended`, a failure naming the frame of the wait it came in at, where it did at one. */
export const failedIn = (ended: StoodAs, at: WaitTold | undefined): StoodAs =>
  ended.error === undefined || at?.frame === undefined
    ? ended
    : { ...ended, error: { ...ended.error, frame: at.frame } };

/**
 * How a stream standing as `as` ended, where it did by no return, at the wait `at` where its end
 * came as it waited: the one fact of its end (moments.ts `Stood.end`); none while it goes on.
 */
export const ending = ({ state }: StoodAs, at?: WaitTold): Pick<Stood, 'end'> =>
  state === 'failed' || state === 'unsettled'
    ? { end: { what: state, ...(at === undefined ? {} : { at }) } }
    : {};

type Moved = Pick<Stood, 'gone' | 'waits' | 'awaitsMore'>;

/** How a stream's waits moved from `before` to `now`, each wait that stood the one it was. */
export const moved = (before: readonly WaitHeard[], now: readonly WaitHeard[]): Moved => ({
  gone: before.filter((heard) => !now.includes(heard)),
  waits: now,
  awaitsMore: now.some((heard) => !before.includes(heard)),
});

/** A stream that began, standing on no wait before or now. */
export const begun = {
  ran: [{ kind: 'began' }],
  runs: false,
  ...moved([], []),
  saved: false,
} as const;

/** A call that returned `value`, as what ran. */
export const returnedWith = (value: RecordedValue | undefined): Ran => ({
  kind: 'returned',
  ...(value === undefined ? {} : { value }),
});

export function startEnded(end: StartEnd, returned: RecordedValue | undefined): StoodAs {
  switch (end.kind) {
    case 'failed':
      return failed(end);
    case 'unsettled':
      return { state: 'unsettled' };
    default:
      return { state: 'returned', ...(returned === undefined ? {} : { returned }) };
  }
}

/**
 * How a context stands by a commit telling `state`: whether it `waits` on something and has a call
 * `open`, `ran` what ran in it since its last commit, and `stood` how it stood then. One with
 * neither stands by its last call: `returned` with what that gave, the one before where none ran
 * since.
 */
export function contextStanding(
  state: ContextState,
  { waits, open }: { readonly waits: boolean; readonly open: boolean },
  ran: readonly Ran[],
  stood: StoodAs | undefined,
): StoodAs {
  if (state.kind === 'panicked' || state.kind === 'terminated') {
    return failed(state);
  }
  if (state.kind === 'waiting' && waits) {
    return { state: 'waiting' };
  }
  if (state.kind === 'ready' || (state.kind === 'waiting' && open)) {
    return { state: 'running' };
  }
  const last = ran.findLast((each) => each.kind === 'returned');
  if (state.kind !== 'finished' && last === undefined && stood?.state !== 'returned') {
    return { state: 'resting' };
  }
  const value = last === undefined ? stood?.returned : last.value;
  return { state: 'returned', ...(value === undefined ? {} : { returned: value }) };
}
