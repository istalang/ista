/**
 * The natives of the prelude's futures, resolvers and waits: each one call of a run primitive
 * (runtime/run/run-primitives.ts), which the run gives its natives as the `run` capability.
 */

import {
  functionKey,
  knownTypeKey,
  type NativeKeys,
  parameterKey,
} from '../../definition/keys/native-keys.ts';
import { elementsOf } from '../../definition/values/kinds.ts';
import type { Value } from '../../definition/values/values.ts';
import { wellKnown } from '../../foundation/language/well-known/index.ts';
import { costs, fixed } from '../../runtime/natives/costs.ts';
import type { NativeContext, Natives } from '../../runtime/natives/index.ts';
import type { RunPrimitives, WithRun } from '../../runtime/natives/run-primitives.ts';
import { arrayOf, given } from '../values/arguments.ts';

const value = parameterKey('T');
const future = knownTypeKey(wellKnown.future, value, parameterKey('K'));
const call = knownTypeKey(wellKnown.call);
const action = functionKey([], 'Unit');

type RunNatives = Natives<NativeContext & WithRun>;

/**
 * A native that only has the run do something with what it was passed, and gives nothing. Loading
 * made sure each argument its extern declares was passed (`given`), so none is checked again here.
 */
const doing = (act: (run: RunPrimitives, ...passed: Value[]) => void) =>
  fixed((passed: readonly Value[], { run }: WithRun) => {
    act(run, ...passed);
    return null;
  });

export const runNatives = (keys: NativeKeys): RunNatives => ({
  ...futureNatives(keys),
  ...callNatives(keys),
});

/** What futures, what waits on them and their settling stand on. */
const futureNatives = (keys: NativeKeys): RunNatives => {
  const waitersType = keys.type('_Waiters', value, parameterKey('K'));
  return {
    [keys.of('_settled', future)]: fixed(([settled], { run }) => run.settled(given(settled))),
    [keys.of('_valueOf', future)]: fixed(([settled], { run }) => run.valueOf(given(settled))),
    [keys.of('_followed', future)]: fixed(([followed], { run }) => run.followed(given(followed))),
    [keys.of('_cameToWait', future, functionKey([future], 'Bool'))]: doing((run, waited, taken) =>
      run.cameToWait(waited, taken),
    ),
    [keys.of('_waitersOf', future)]: fixed(([waited], { run }) => {
      const waiters = run.waitersOf(given(waited));
      return arrayOf(waiters === undefined ? [] : [waiters]);
    }),
    [keys.of('_wait', future, waitersType, functionKey([value], 'Unit'), action, action)]: fixed(
      ([waited, kept, arrived, disposed, awaited], { run }) => {
        run.wait(given(waited), {
          waiters: given(kept),
          arrived: given(arrived),
          disposed: given(disposed),
          awaited: given(awaited),
        });
        return null;
      },
    ),
    [keys.of('_settleAll', knownTypeKey(wellKnown.array, future), value)]: costs(
      { walks: [0] },
      ([futures, settled], context) => {
        context.run.settleAll(elementsOf(futures), given(settled));
        return null;
      },
    ),
    [keys.of('_pendingFuture')]: fixed((_, { run }) => run.pendingFuture()),
    [keys.of('_settle', future, value)]: doing((run, settling, settled) =>
      run.settle(settling, settled),
    ),
  };
};

/** What calls readied, parked and unparked stand on. */
const callNatives = (keys: NativeKeys): RunNatives => ({
  [keys.of('_later', action)]: doing((run, callback) => run.later(callback)),
  [keys.of('_unpark', call, 'Int')]: doing((run, parked, position) => run.unpark(parked, position)),
  [keys.of('_awaiting', call, future)]: doing((run, waiting, awaited) =>
    run.awaiting(waiting, awaited),
  ),
  [keys.of('_waitEnded', call)]: doing((run, waiting) => run.waitEnded(waiting)),
  [keys.of('_stayRunning', call)]: doing((run, running) => run.stayRunning(running)),
});
