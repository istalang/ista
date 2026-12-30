/**
 * Where and when each timer of a run was made (docs/arch/playground.md, The record), for the
 * Clock to lead to the line that set a timer, which is seldom the line that waits for it
 * (`const reminder = time.delay(2d)`, awaited lines later in a `select`).
 *
 * - **Derived from the record alone:** the std tells what a future it made is of (the `of`
 *   event), and the statement running beneath it then, the person's or a library's, is the one
 *   that made the timer. Nothing is asked of the runtime's timers for it. Rejected: a site kept on the timer by
 *   `time.delay`'s native, a second way to know where code runs.
 * - **The first making stands:** a stretch that failed and runs again makes its timers again, at
 *   the same lines, and what a person saw of the first is not moved.
 * - A build that records nothing tells none: a timer is then shown by its wait.
 */

import type { RecordEvent } from '../../../runtime/run/compiled/recording/events.ts';
import type { RecordNames } from '../../build/record-names.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import { type RanBy, streamOf } from '../../protocol/ran-by.ts';
import type { StreamSteps } from '../../protocol/record/stream-steps.ts';
import { timeTold } from '../../protocol/time-told.ts';
import { statementSite } from './named.ts';

type TimerSet = NonNullable<EventOf<'timer'>['timers'][number]['set']>;

export class TimersSet {
  readonly #set = new Map<string, TimerSet>();

  /** Keeps what `event`, just kept by `of`'s `stream`, says of a timer made, the clock at `now`. */
  heard(
    of: RanBy,
    event: RecordEvent,
    {
      stream,
      names,
      now,
    }: { readonly stream: StreamSteps; readonly names: RecordNames; readonly now: number },
  ): void {
    if (event.kind !== 'of') {
      return;
    }
    const cause = timeTold(event.of);
    const key = cause.kind === 'timer' ? keyOf(of, cause.until) : undefined;
    if (key === undefined || this.#set.has(key)) {
      return;
    }
    const running = stream.stackOf(event.frame)?.find(({ at }) => at !== undefined);
    this.#set.set(key, {
      at: now,
      site:
        running?.at === undefined ? undefined : statementSite(names, running.function, running.at),
    });
  }

  /** Where and when the timer of `of` due at `at` was made, where the record told. */
  of(of: RanBy, at: number): TimerSet | undefined {
    return this.#set.get(keyOf(of, at));
  }
}

const keyOf = (of: RanBy, at: number) => `${streamOf(of)} ${at}`;
