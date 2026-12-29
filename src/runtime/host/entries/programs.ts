/**
 * Deployed programs (§17.1): what a host starts of a program by key, with its arguments as JSON, and
 * the contexts of it a host activates (activation.ts). Each runs in a world of its own, bound to the
 * externs the host gives with it (entry-worlds.ts).
 *
 * - A start runs on a turn of its own, as every host call does (apart-calls.ts).
 * - A host starts live or simple code only, as a live run: in memory, never written to the store,
 *   its promise settling with how it ended, at once when its root call returns (§18). Ista code
 *   runs in the contexts live code calls (§17.1), each an instance of the world, which a start's
 *   options (`crashEveryAwait`, §18) hold for.
 * - What crosses is JSON: arguments are decoded by the start entry, and the outcome encoded by
 *   the start's encoder, its type's codec, the moment the root call's outcome settles; an outcome
 *   JSON can't hold refuses the start, once the run finished.
 * - A host's misuse of a resolver panics the run, even in the step its root returned in
 *   (runtime/natives/run-capabilities.ts `HostFilling`).
 * - A start ends once, as a `LiveEnd` (definition/run/live-ends.ts), its failure typed; a host
 *   reads it as an instance's state (`Advanced`), and a live start (runtime/program.ts) as itself.
 * - A start of simple code may also run now (`startRunNow`), off a turn of its own: the build's
 *   side calls (definition/run/side-programs.ts), which the checker runs while it checks, and
 *   checking is synchronous. Both run one body (live-start.ts `starting`): a host's start is the one
 *   start of a paced run let on by the clock and its host (paced-run.ts), one run now has nothing
 *   to wait on, simple code returning at once.
 */

import { encodeJson } from '../../../definition/formats/codec.ts';
import type { LiveEnd } from '../../../definition/run/live-ends.ts';
import type { RunTables } from '../../../definition/run/run-tables.ts';
import type { Value } from '../../../definition/values/values.ts';
import { failureMessage } from '../../../foundation/language/failure-messages.ts';
import { unreachable } from '../../../foundation/structures/unreachable.ts';
import type { Advanced, Finished, InstanceState, LogRecord } from '../../instance-state.ts';
import { Refusal } from '../../refusal.ts';
import { byClockAndHost } from '../driving/world-driving.ts';
import type { DurableWorld } from '../durable-world.ts';
import type { WorldProgram } from '../programs/program.ts';
import { type Activation, type ActivationOptions, activate } from './activation.ts';
import { calledApart } from './apart-calls.ts';
import type { EntryWorlds } from './entry-worlds.ts';
import { type StartRequest, type StartRun, startedNow } from './live-start.ts';
import { PacedRun } from './paced-run.ts';

export interface DeployedProgram {
  readonly hash: string;
  readonly tables: RunTables;
  /** Starts the function `request` names, `main` by default, as the live run `name`. */
  readonly start: (name: string, request?: StartRequest) => Promise<Advanced>;
  /** `start`, ended as itself rather than as an instance's state. */
  readonly startRun: (name: string, request?: StartRequest) => Promise<StartRun>;
  /** `startRun` of simple code, run now: its root call returns at once (the banner). */
  readonly startRunNow: (name: string, request?: StartRequest) => StartRun;
  /** Activates the context `context` of the program, as `options` say (activation.ts). */
  readonly activate: (context: string, options?: ActivationOptions) => Promise<Activation>;
  /** A finished instance's outcome as JSON text. */
  readonly outcomeText: (finished: Finished) => string;
}

/** `program`, deployed to `entryWorlds`'s runtime: what a host starts, activates and reads of it. */
export function deployed(entryWorlds: EntryWorlds, program: WorldProgram): DeployedProgram {
  const { tables, hash } = program;
  const worldOf = (request: StartRequest) => entryWorlds.world(request, { running: program });
  const startRun = (name: string, request: StartRequest = {}) =>
    calledApart(() => started(worldOf(request), program, name, request));
  return {
    hash,
    tables,
    startRun,
    startRunNow: (name, request = {}) =>
      startedNow(worldOf(request), program, { name, ...request }),
    start: async (name, request) => {
      const { end, logs } = await startRun(name, request);
      return { state: stateOf(end), spawned: [], logs };
    },
    activate: (context, options = {}) =>
      calledApart(() => activate(entryWorlds, program, context, options)),
    outcomeText: (finished) =>
      finished.encoded === undefined ? plainText(finished.outcome) : encodeJson(finished.encoded),
  };
}

/** Runs a start of `program` as the live run `name` until its root call's outcome settles. */
async function started(
  world: DurableWorld,
  program: WorldProgram,
  name: string,
  request: StartRequest,
): Promise<StartRun> {
  const logs: LogRecord[] = [];
  let end: LiveEnd | undefined;
  const paced = new PacedRun(world, program, {
    ended: (_, ended) => {
      end = ended;
    },
    logged: (record) => logs.push(record),
  });
  paced.start(name, request);
  await paced.drive(byClockAndHost(), () => end !== undefined);
  paced.leaveUnsettled();
  return { end: end ?? unreachable('A start left unsettled has ended so.'), logs };
}

/** A start's end as a host reads an instance's state: its failure a panic, by its message. */
function stateOf(end: LiveEnd): InstanceState {
  switch (end.kind) {
    case 'finished':
      return { kind: 'finished', outcome: end.value, encoded: end.encoded?.outcome };
    case 'failed':
      return { kind: 'panicked', message: failureMessage(end.failure), trace: end.failure.trace };
    case 'unsettled':
      return { kind: 'waiting', until: undefined, watching: [] };
    default:
      return end satisfies never;
  }
}

/**
 * An outcome no encoding wrote, a spawned instance's (§17.1), as JSON text: a primitive as JSON writes
 * it, an int exactly; anything else has no text without its type's codec.
 */
function plainText(outcome: Value): string {
  if (typeof outcome === 'bigint') {
    return outcome.toString();
  }
  if (
    outcome === null ||
    typeof outcome === 'string' ||
    typeof outcome === 'boolean' ||
    typeof outcome === 'number'
  ) {
    return JSON.stringify(outcome);
  }
  throw new Refusal('noJsonForm', "The outcome has no JSON form without its type's codec.");
}
