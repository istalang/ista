/**
 * What a stand of a stream begins (docs/arch/playground.md, Stepping): the contexts and jobs the
 * run says the futures of its calls are of, and those it stopped awaiting, as the streams that
 * ran them. Read by a step into, which enters them, a step back into, which goes back to where
 * they ended, and a step over, which runs whole the jobs its line delegated (places-stepped.ts).
 *
 * What a stand begins is what the run says (`BegunTold.begun`: `runtime.once` and `delegate`
 * say so in the record), never a future it merely holds or hands on.
 */

import { callsIn } from '../../../history/steps/calls-told.ts';
import { isOnLinesOf } from '../../../history/steps/spots.ts';
import type { Stand, StepOutline } from '../../../history/steps/stands.ts';
import type { StoodOn } from '../../../history/steps/stepping.ts';
import { type Moment, ownerOf, type Steps } from '../../../history/stretches.ts';
import { onTrack } from '../../../history/track-stretches.ts';
import type { Awaited } from '../../../protocol/awaited.ts';
import {
  type JobNamed,
  type RanBy,
  ranOf,
  sameJob,
  streamOf,
  trackOf,
} from '../../../protocol/ran-by.ts';
import type { Begun } from '../../record/statement-record.ts';
import { isOver } from '../streams-kept.ts';

/** What a run told that says what its stands began. */
export interface BegunTold {
  /** Every moment told of the run, by its number. */
  readonly moments: () => readonly Moment[];
  /** The steps held of a stream, their values left out. */
  readonly outline: (stream: string) => readonly StepOutline[];
  /** What the calls a stream made from its step `from` on began, each with its step, where the run says. */
  readonly begun: (stream: string, from?: number) => readonly Begun[];
}

/** Whether a stream is one of those sought. */
type OfStream = (stream: string) => boolean;

/** A context or a job a stand began or awaited, as the streams that ran it. */
export interface LaneBegun {
  /** Its streams: a context's own with its jobs', a job's of whichever attempt. */
  readonly of: OfStream;
  /** Those whose end is its own: a context's, not its jobs'. */
  readonly own: OfStream;
}

/** The lane of what `given` is the future of; none of anything else. */
function laneOf(given: Awaited): LaneBegun | undefined {
  if (given.kind === 'instance') {
    const own = streamOf({ context: given.instance });
    return { of: onTrack({ context: given.instance }), own: (stream) => stream === own };
  }
  const job = given.kind === 'job' ? given.job : undefined;
  const of: OfStream = (stream) => {
    const ran = ranOf(stream);
    return job !== undefined && 'job' in ran && sameJob(ran.job, job);
  };
  return job && { of, own: of };
}

/**
 * Those of `lanes` that had ended before the moment numbered `moment`: returned, failed or left
 * unsettled, their result there to go on with. One that runs on has returned nothing.
 */
export function endedOf(
  told: BegunTold,
  lanes: readonly LaneBegun[],
  moment: number,
): readonly LaneBegun[] {
  const moments = told.moments();
  return lanes.filter(({ own }) => {
    const last = moments.findLast((each) => own(each.stream) && each.moment < moment);
    return last !== undefined && isOver(last.stood);
  });
}

/** The step of the call of its context's that delegated `job`, where the record holds it. */
function delegatedBy(told: BegunTold, job: JobNamed): number | undefined {
  return told
    .begun(streamOf({ context: job.context }))
    .findLast(({ of }) => of.kind === 'job' && sameJob(of.job, job))?.step;
}

/** A call that began a context or a job: its stream, and its step where the record holds it. */
export interface BegunAt {
  readonly stream: string;
  readonly step: number | undefined;
}

/**
 * The call that began what `ran` is, a job by its context's `delegate` or a context by whichever
 * stream's call the run says its future is of; none for a start, which no line began, or a
 * context no record held tells of.
 */
export function begunAt(told: BegunTold, ran: RanBy): BegunAt | undefined {
  if ('job' in ran) {
    return { stream: streamOf({ context: ran.job.context }), step: delegatedBy(told, ran.job) };
  }
  if (!('context' in ran)) {
    return undefined;
  }
  for (const stream of new Set(told.moments().map((each) => each.stream))) {
    // The first such: a later call given the same key is handed the context already begun.
    const call = told
      .begun(stream)
      .find(({ of }) => of.kind === 'instance' && of.instance === ran.context);
    if (call !== undefined) {
      return { stream, step: call.step };
    }
  }
  return undefined;
}

/**
 * Each context and job the stand `stand` of `stream` begins, its steps going to
 * `to`: what the run says the futures are of, of the calls made under it, then what it stopped
 * awaiting. Under it by who called whom, never by the steps between alone: across a wait the
 * stream runs other frames meanwhile, a context's own std code begun lines before among them.
 */
export function begunBy(
  told: BegunTold,
  stream: string,
  { stand, stack }: StoodOn,
  to: number,
): readonly LaneBegun[] {
  if (stand === undefined) {
    return [];
  }
  const steps = told.outline(stream);
  const calls = callsIn(steps, stack);
  const made = steps.filter(
    ({ kind, step }) => kind === 'call' && step >= stand.step && step <= to,
  );
  const written = new Set(
    made.flatMap((each) =>
      each.kind === 'call' && each.parent === stand.frame ? [each.frame] : [],
    ),
  );
  const frameAt = new Map(made.map(({ step, frame }) => [step, frame]));
  const isUnder = (frame: number | undefined) =>
    frame !== undefined &&
    (written.has(frame) || [...calls.callersOf(frame)].some((caller) => written.has(caller)));
  const begun = told
    .begun(stream, stand.step)
    .filter(({ step }) => step <= to && isUnder(frameAt.get(step)));
  const said = [...begun.map(({ of }) => of), ...awaitedAt(told, stream, stand)];
  return said.flatMap((each) => laneOf(each) ?? []);
}

/** What `stream` stopped awaiting on the stand `stand`, where it stopped there. */
function awaitedAt(told: BegunTold, stream: string, stand: Stand): readonly Awaited[] {
  const stop = ownerOf(told.moments(), stream, stand.step);
  return stop?.what.kind === 'awaited'
    ? stop.stood.waits.filter(({ site }) => site !== undefined && isOnLinesOf(stand.site, site))
    : [];
}

/** Whether `job` is a stream of a job that `stream`, its context's own, delegated within `steps`. */
export function isDelegatedIn(
  told: BegunTold,
  job: string,
  stream: string,
  steps: Steps | undefined,
): boolean {
  const by = ranOf(job);
  if (steps === undefined || !('job' in by) || stream !== streamOf(trackOf(by))) {
    return false;
  }
  const delegated = delegatedBy(told, by.job);
  return delegated !== undefined && delegated >= steps.from && delegated <= steps.to;
}
