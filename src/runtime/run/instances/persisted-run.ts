/** A run's state beside its objects, as a snapshot writes it (host/instances/snapshot/) and a run read back takes it. */

import type { PersistedReady } from '../executions/ready-queue.ts';
import type { Timer } from '../executions/timers.ts';
import type { Execution } from '../objects/execution.ts';
import type { PendingWatch } from './end-watches.ts';
import type { RunningInvocation } from './invocations.ts';
import type { Binding } from './slots.ts';

/** What a run keeps beside its objects: how many it made, and what each of its parts holds. */
export interface PersistedRun {
  readonly serial: number;
  readonly live: readonly Execution[];
  readonly timers: readonly Timer[];
  readonly watches: readonly PendingWatch[];
  readonly invocations: readonly RunningInvocation[];
  readonly ready: readonly PersistedReady[];
  readonly bindings: readonly Binding[];
}
