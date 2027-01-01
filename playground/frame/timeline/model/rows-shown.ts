/**
 * What of a run the timeline draws (timeline-model.ts), by the two things a person says of it: the
 * paths asked to be seen (the session's `PathsShown`, the rule a step goes by too) and whether
 * what returned is left out.
 *
 * - **One answer per step, by its own path, wherever it runs.** A stretch says which modules it
 *   began a line of (`Moment.ranIn`, told with its moments and kept for the run's life), so what
 *   is drawn never waits for a later answer and never changes as a record drops steps.
 * - **A row or a lane is drawn where what it runs is in a path shown, or it began a line of
 *   one:** a start, a context and a job alike. The person's own block run inside a library's job
 *   has that job's lane, which draws the stretches that ran the block and no other. One whose
 *   function is not told yet is drawn until it is.
 * - **A stretch has a column where it ran something shown:** one that began no line of a path
 *   shown and awaited in a hidden one is that path's work alone (a wait inside a library a line
 *   called), whoever's row it is on. One that still runs is drawn, and one that ended its
 *   stream: how a row ended is never hidden.
 * - **A wait in a hidden path is no place of its own** where its stretch is drawn for the lines
 *   before it: its mark stands, but neither the keys nor a drag lead to a line the person asked
 *   not to see.
 * - **What a path hides is absent, not blank:** it takes no column, so what is left closes up,
 *   and the line of whoever waited for it goes on over the wait (rows.ts).
 * - **What returned and is left out keeps its columns:** that switch folds rows away, it does not
 *   say their work is not to be seen.
 * - **What is selected is always drawn,** whole where nothing of it is shown, and a context with
 *   something drawn under it, a context or a lane: hiding it would leave the page looking at
 *   nothing, or the row under it with nothing to hang from. A job selected is drawn on its
 *   function's lane, itself alone: no other job of that lane which the paths hide comes with
 *   it, nor the waits of its context where that is hidden and has its row by the lane, so
 *   selecting what is shown anyway changes nothing drawn (stepping into a job must not make
 *   another appear beside it, nor its context's hidden stretches).
 *
 * Rejected: hiding by the stream alone, a row's function deciding for all it ran. A function shown
 * calls hidden code that waits, and each of those waits stood as a column of its own.
 * Rejected: asking the session's `places` whether a stretch began a shown line. The answer came
 * after the stretch was drawn, so each hidden wait showed and closed again as a program played,
 * and once a record had dropped the steps it said none had run.
 */

import {
  type EventOf,
  everyPathShown,
  isFunctionShown,
  isPathShown,
  type Moment,
  modulesRanIn,
  type PathsShown,
  type RanBy,
  ranOfStanding,
  type Stretch,
  sameRan,
  streamOf,
  stretchesOf,
  trackOf,
  type Viewed,
} from '@istalang/ista/playground';
import { hasRan, hasReturned, type RanNode, ranTree } from '../../../view/ran.ts';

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
  /** Whether `stream` has a row or a lane: no path hides what it runs. */
  readonly isDrawn: (stream: string) => boolean;
  /** Whether `stretch` has a column (the banner). */
  readonly isStretchDrawn: (stretch: Stretch) => boolean;
  /** Whether `moment` is a place of its own to look at: not a wait in a hidden path. */
  readonly isStopDrawn: (moment: Moment) => boolean;
  /** Why no row is drawn though something ran, each reason that left a row out; none where a row is. */
  readonly leftOut: readonly ('path' | 'returned')[];
}

/** The kinds of stop that end a stream: drawn wherever they happened, or how it ended would be lost. */
const ends: ReadonlySet<Moment['what']['kind']> = new Set(['returned', 'failed', 'unsettled']);

/** Why none of `viewed`'s rows is drawn, `byPath` those no path hides. */
const leftOutOf = (viewed: Viewed, byPath: readonly RanNode[]): RowsShown['leftOut'] => [
  ...(byPath.length < ranTree(viewed).length ? (['path'] as const) : []),
  ...(byPath.length > 0 ? (['returned'] as const) : []),
];

/** The streams of `viewed` with a stretch `ranShown` says began a line shown, whatever function each runs. */
const streamsHolding = (
  { moments }: Pick<Viewed, 'moments'>,
  ranShown: (stretch: Stretch) => boolean,
): ReadonlySet<string> =>
  new Set(
    stretchesOf(moments)
      .filter(ranShown)
      .map(({ stream }) => stream),
  );

/** What of `viewed` is drawn as `shows` says (the banner). */
export function rowsShown(viewed: Viewed, { hideReturned, paths }: Shows): RowsShown {
  const { selection } = viewed;
  const kept = selection && trackOf(selection);
  const ranShown = (stretch: Stretch) =>
    modulesRanIn(stretch).some((module) => isPathShown(paths, module));
  const holding = streamsHolding(viewed, ranShown);
  const isRunShown = (ran: RanBy, { function: called }: { readonly function?: string }) =>
    called === undefined || isFunctionShown(paths, called) || holding.has(streamOf(ran));
  const isJobShown = (job: EventOf<'job'>) => isRunShown(ranOfStanding(job), job);
  const jobs = [...viewed.jobs.values()];
  const chosen = jobs.find((job) => sameRan(ranOfStanding(job), selection));
  const laned = jobs.filter((job) => isJobShown(job) || job === chosen);
  const isHidden = (node: RanNode) =>
    !(
      isRunShown(node.ran, node.standing) ||
      laned.some((job) => sameRan({ context: job.context }, node.ran))
    );
  const byPath = ranTree(viewed, isHidden, kept);
  const nodes = hideReturned
    ? ranTree(viewed, (node) => isHidden(node) || hasReturned(node), kept)
    : byPath;
  const contexts = new Set(byPath.map(({ ran }) => streamOf(ran)));
  const drawn = new Set([...contexts, ...laned.map((job) => streamOf(ranOfStanding(job)))]);
  // Drawn for being selected, with nothing shown of it: all of it, or it would be bare. Itself
  // alone: the context of a job selected has its row by the job's lane, and no wait of its own.
  const whole = new Set(
    [
      ...byPath.filter(
        (node) => sameRan(node.ran, selection) && !isRunShown(node.ran, node.standing),
      ),
      ...laned.filter((job) => !isJobShown(job)).map((job) => ({ ran: ranOfStanding(job) })),
    ].map(({ ran }) => streamOf(ran)),
  );
  const isStopDrawn = ({ site, stream, what }: Moment) =>
    site === undefined ||
    isPathShown(paths, site.module) ||
    whole.has(stream) ||
    ends.has(what.kind);
  const isHiddenWork = (stretch: Stretch) =>
    stretch.stop !== undefined && !isStopDrawn(stretch.stop) && !ranShown(stretch);
  return {
    nodes,
    isJobDrawn: (job) => laned.includes(job),
    isDrawn: (stream) => drawn.has(stream),
    isStretchDrawn: (stretch) => drawn.has(stretch.stream) && !isHiddenWork(stretch),
    isStopDrawn,
    leftOut: nodes.length === 0 && hasRan(viewed) ? leftOutOf(viewed, byPath) : [],
  };
}
