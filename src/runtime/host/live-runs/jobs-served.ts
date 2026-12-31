/**
 * The delegated jobs a runtime's live runs serve (§14), each attempt of one told apart
 * (observer/runs.ts `JobRan`), and its beginning and end told the host that watches
 * (`RunObserver.served`).
 *
 * - **A runtime keeps one,** across its worlds (entries/entry-worlds.ts): a job let go of by one
 *   live run and run again by another is counted on, so no two attempts bear one number.
 * - **An attempt ends once:** as the call that began it ends, or with the run serving it
 *   (index.ts `LiveRuns.ended`), whichever comes first, so a host is never told of work a run that
 *   is gone would do.
 */

import type { JobLink } from '../../observer/jobs.ts';
import type { JobEnd, RunObserver } from '../../observer/observer.ts';
import { type JobRan, ranKey } from '../../observer/runs.ts';
import type { Run } from '../../run/run.ts';

export class JobsServed {
  readonly #observer: RunObserver | undefined;
  /** How many attempts of each job began, by its instance and number. */
  readonly #attempts = new Map<string, number>();
  /** The attempts running, each with the run serving it. */
  readonly #running = new Map<string, { readonly job: JobRan; readonly by: Run }>();

  constructor(observer: RunObserver | undefined) {
    this.#observer = observer;
  }

  /** Live code of `by` begins `job`: the attempt it is. */
  began(by: Run, { instance, job: number }: JobLink): JobRan {
    const counted = `${String(number)} ${instance}`;
    const attempt = this.#attempts.get(counted) ?? 0;
    this.#attempts.set(counted, attempt + 1);
    const job: JobRan = { kind: 'job', instance, job: number, attempt };
    this.#running.set(ranKey(job), { job, by });
    this.#observer?.served(job, { kind: 'began', by: by.instance.named });
    return job;
  }

  /** The attempt `job` is over, ended as `how` says. */
  ended(job: JobRan, how: JobEnd): void {
    if (this.#running.delete(ranKey(job))) {
      this.#observer?.served(job, { kind: 'ended', how });
    }
  }

  /** The attempts `by` serves now, in the order they began. */
  of(by: Run): readonly { readonly job: JobRan }[] {
    return [...this.#running.values()].filter((each) => each.by === by);
  }

  /** The run serving the attempt `job`, while it runs. */
  servedBy(job: JobRan): Run | undefined {
    return this.#running.get(ranKey(job))?.by;
  }
}
