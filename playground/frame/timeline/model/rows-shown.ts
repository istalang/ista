/**
 * What of a run the timeline draws (timeline-model.ts), by the two things a person says of it: the
 * paths asked to be seen (the session's `PathsShown`, the rule a step goes by too) and whether
 * what returned is left out.
 *
 * - **A row is drawn where what it runs is in a path shown:** a start, a context and a job alike,
 *   by the function each runs. One whose function is not told yet is drawn until it is.
 * - **What a path hides is absent, not blank:** its stretches take no column, so what is left
 *   closes up, and the line of whoever waited for it goes on over the wait (rows.ts).
 * - **What returned and is left out keeps its columns:** that switch folds rows away, it does not
 *   say their work is not to be seen.
 * - **What is selected is always drawn,** and a context with something drawn under it: hiding it
 *   would leave the page looking at nothing, or the row under it with nothing to hang from. A job
 *   selected brings the lane it is in, which is its function's.
 */

import {
  type EventOf,
  everyPathShown,
  isFunctionShown,
  type PathsShown,
  type RanBy,
  sameRan,
  streamOf,
  trackOf,
  type Viewed,
} from '@istalang/ista/playground';
import { hasReturned, type RanNode, ranTree } from '../../../view/ran.ts';

/** What a person says of what the timeline shows. */
export interface Shows {
  readonly hideReturned: boolean;
  readonly paths: PathsShown;
}

/** Everything that ran, shown. */
export const allShown: Shows = { hideReturned: false, paths: everyPathShown };

export interface RowsShown {
  /** The starts and the contexts with a row, in the order drawn. */
  readonly nodes: readonly RanNode[];
  /** Whether the jobs of `job`'s function under its context have a lane. */
  readonly isJobDrawn: (job: EventOf<'job'>) => boolean;
  /** Whether the stretches of `stream` have columns: no path hides it. */
  readonly isDrawn: (stream: string) => boolean;
}

const ranOfJob = ({ context, number, attempt }: EventOf<'job'>): RanBy => ({
  job: { context, number, attempt },
});

/** What of `viewed` is drawn as `shows` says (the banner). */
export function rowsShown(viewed: Viewed, { hideReturned, paths }: Shows): RowsShown {
  const { selection } = viewed;
  const kept = selection && trackOf(selection);
  const isRunShown = ({ function: called }: { readonly function?: string }) =>
    called === undefined || isFunctionShown(paths, called);
  const isHidden = (node: RanNode) => !isRunShown(node.standing);
  const byPath = ranTree(viewed, isHidden, kept);
  const jobs = [...viewed.jobs.values()];
  const chosen = jobs.find((job) => sameRan(ranOfJob(job), selection));
  const contexts = new Set(byPath.map(({ ran }) => streamOf(ran)));
  const isJobDrawn = (job: EventOf<'job'>) =>
    contexts.has(streamOf({ context: job.context })) &&
    (isRunShown(job) || (chosen?.context === job.context && chosen.function === job.function));
  const drawn = new Set([
    ...contexts,
    ...jobs.filter(isJobDrawn).map((job) => streamOf(ranOfJob(job))),
  ]);
  return {
    nodes: hideReturned
      ? ranTree(viewed, (node) => isHidden(node) || hasReturned(node), kept)
      : byPath,
    isJobDrawn,
    isDrawn: (stream) => drawn.has(stream),
  };
}
