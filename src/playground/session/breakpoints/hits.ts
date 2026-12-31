/**
 * The breakpoints a run came to (docs/arch/playground.md, Breakpoints), read off its record: each
 * time a statement one is on began, in the order the run's stretches ran.
 *
 * - **Found once a stretch is over,** as all of a record is: the code between two awaits runs
 *   whole before anything is heard of it. So a run stops after the stretch, and a page stands at
 *   the line.
 * - **Each hit is a place of its own,** the very step its line begins at: every pass of a loop,
 *   two in one stretch alike.
 * - **What was looked through is looked through once** (`next`): a breakpoint set on a line that
 *   already ran is come to by going back and playing from there (`after`).
 * - **A stretch longer than its record keeps is stopped at within its end alone:** a step dropped
 *   is no hit. That one may be missing is said (`missed`), never which. Rejected: the runner
 *   finding them as the code runs, which would have it hold what a page asks and a stack for each.
 */

import type { Site } from '../../../runtime/observer/sites.ts';
import { linesOf } from '../../history/lines.ts';
import { momentsOf, stretchesOf } from '../../history/stretches.ts';
import type { Place } from '../../protocol/page-commands.ts';
import type { RunKept } from '../run/run-kept.ts';

/** What a build is stopped at. */
export interface StopsAt {
  /** Whether a statement at `site` is. */
  readonly line: (site: Site) => boolean;
  /** Whether a line of the author's is, and one of a library's. */
  readonly authors: boolean;
  readonly libraries: boolean;
}

/** A place with where it is in the run: its stretch, by the order they began, and its step in it. */
interface Ordered {
  readonly place: Place;
  readonly stretch: number;
  readonly step: number;
}

const isBefore = (one: Ordered, other: Ordered): boolean =>
  one.stretch === other.stretch ? one.step < other.step : one.stretch < other.stretch;

export class Hits {
  readonly #kept: Pick<RunKept, 'record' | 'moments'>;
  readonly #stopsAt: () => StopsAt | undefined;
  /** By stream, the last step looked through. */
  #seen: ReadonlyMap<string, number> = new Map();
  #missed = false;

  /** The hits of the run `kept` keeps, by what `stopsAt` says it stops at; none where at nothing. */
  constructor(kept: Pick<RunKept, 'record' | 'moments'>, stopsAt: () => StopsAt | undefined) {
    this.#kept = kept;
    this.#stopsAt = stopsAt;
  }

  /** The first come to since this was last asked, all that ran by now looked through. */
  next(): Place | undefined {
    const seen = this.#seen;
    const since = (stream: string) => seen.get(stream) ?? -1;
    const { spans } = this.#kept.record;
    this.#seen = new Map([...spans].map(([stream, { last }]) => [stream, last]));
    this.#missed ||= this.#dropped(since);
    return this.#first(since)?.place;
  }

  /** Whether one may have been passed in steps dropped before they were looked through. */
  get missed(): boolean {
    return this.#missed;
  }

  /** Whether a step past the one `since` says of its stream was dropped, of whose code is stopped at. */
  #dropped(since: (stream: string) => number): boolean {
    const { authors = false, libraries = false } = this.#stopsAt() ?? {};
    return [...this.#kept.record.spans].some(
      ([stream, { authorsFrom, othersFrom }]) =>
        (authors && authorsFrom > since(stream) + 1) ||
        (libraries && othersFrom > since(stream) + 1),
    );
  }

  /** The first after `from` in what ran, from its start with none; before `before` where one is given. */
  after(from: Place | undefined, before?: Place): Place | undefined {
    const order = this.#ordering();
    const start = from && order(from);
    const first = this.#first(
      () => -1,
      (hit) => start === undefined || isBefore(start, hit),
    );
    return first !== undefined && (before === undefined || isBefore(first, order(before)))
      ? first.place
      : undefined;
  }

  /** The first hit past the step `since` says of its stream that `isMeant`. */
  #first(
    since: (stream: string) => number,
    isMeant: (hit: Ordered) => boolean = () => true,
  ): Ordered | undefined {
    const stopsAt = this.#stopsAt();
    if (stopsAt === undefined) {
      return undefined;
    }
    const order = this.#ordering();
    // The first of each stream, whose own come in their order; of those, the first in the run's.
    return [...this.#kept.record.spans]
      .filter(([stream, { last }]) => last > since(stream))
      .flatMap(
        ([stream]) =>
          this.#places(stream, since(stream) + 1, stopsAt)
            .map(order)
            .find(isMeant) ?? [],
      )
      .reduce<Ordered | undefined>(
        (first, hit) => (first === undefined || isBefore(hit, first) ? hit : first),
        undefined,
      );
  }

  /** The places of `stream` that `stopsAt` stops at, from its step `from`: each of the moment its stretch ends in. */
  #places(stream: string, from: number, stopsAt: StopsAt): readonly Place[] {
    const { record, moments } = this.#kept;
    const its = moments.told.filter((moment) => moment.stream === stream);
    let at = 0;
    return linesOf(record.outline(stream, from))
      .filter(({ site }) => stopsAt.line(site))
      .flatMap(({ step }) => {
        // Both in the order of their steps: a step's is the first at or after it.
        while (at < its.length && (its[at]?.step ?? -1) < step) {
          at += 1;
        }
        const { moment } = its[at] ?? {};
        return moment === undefined ? [] : [{ moment, step }];
      });
  }

  /** What places a place in the run, its stretches read once. */
  #ordering(): (place: Place) => Ordered {
    const { told } = this.#kept.moments;
    const stretchOf = new Map(
      stretchesOf(told).flatMap((stretch, at) =>
        momentsOf(stretch).map(({ moment }) => [moment, at] as const),
      ),
    );
    return (place) => ({
      place,
      stretch: stretchOf.get(place.moment) ?? told.length,
      step: place.step ?? told[place.moment]?.step ?? -1,
    });
  }
}
