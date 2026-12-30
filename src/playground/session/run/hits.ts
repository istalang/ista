/**
 * The breakpoints a run came to (docs/arch/playground.md, Breakpoints), read off its record: each
 * time a statement one is on began, in the order the run's stretches ran.
 *
 * - **Found once a stretch is over,** as all of a record is: the code between two awaits runs
 *   whole before anything is heard of it. So a run stops after the stretch, and a page stands at
 *   the line.
 * - **Each hit is a place of its own,** every pass of a loop, two in one stretch alike.
 * - **What was looked through is looked through once** (`anyNew`, `next`): a breakpoint set on a
 *   line that already ran is come to by going back and playing from there (`after`).
 * - A step its stream's record dropped is no hit: a stretch longer than what is kept is stopped
 *   at within its end alone.
 */

import { linesOf } from '../../history/lines.ts';
import { type Moment, stretchesOf, stretchOf } from '../../history/stretches.ts';
import type { Place } from '../../protocol/page-commands.ts';
import type { StopsAt } from '../pacing/breakpoints.ts';
import type { StatementRecord } from '../record/statement-record.ts';
import type { PlacesStepped } from './places-stepped.ts';

interface Seams {
  readonly record: Pick<StatementRecord, 'outline' | 'lastSteps'>;
  readonly places: Pick<PlacesStepped, 'ofStep'>;
  /** Every moment told of the run, by its number. */
  readonly moments: () => readonly Moment[];
  /** What the run stops at; none where it stops at nothing. */
  readonly stopsAt: () => StopsAt | undefined;
}

interface Hit {
  readonly place: Place;
  /** Where it is in the run: its stretch, by the order they began, and its step in it. */
  readonly order: readonly [stretch: number, step: number];
}

const isBefore = ([one, step]: Hit['order'], [other, its]: Hit['order']): boolean =>
  one === other ? step < its : one < other;

export class Hits {
  readonly #seams: Seams;
  /** By stream, the last step looked through. */
  #seen: ReadonlyMap<string, number> = new Map();

  constructor(seams: Seams) {
    this.#seams = seams;
  }

  /** Whether a breakpoint was come to since what was last looked through. */
  get anyNew(): boolean {
    return this.#steps((stream) => this.#seen.get(stream) ?? -1).length > 0;
  }

  /** The first come to since what was last looked through, all of which now is. */
  next(): Place | undefined {
    const seen = this.#seen;
    const first = this.#first((stream) => seen.get(stream) ?? -1);
    this.#seen = new Map(this.#seams.record.lastSteps);
    return first?.place;
  }

  /** The first after `from` in what ran, `before` a place where one is given; from its start with no `from`. */
  after(from: Place | undefined, before?: Place): Place | undefined {
    const first = this.#first(() => -1, from && this.#order(from));
    return first === undefined || (before && !isBefore(first.order, this.#order(before)))
      ? undefined
      : first.place;
  }

  /** The steps stopped at of each stream, past the one `since` says of it. */
  #steps(since: (stream: string) => number): readonly { stream: string; step: number }[] {
    const stopsAt = this.#seams.stopsAt();
    if (stopsAt === undefined) {
      return [];
    }
    const { record } = this.#seams;
    return [...record.lastSteps].flatMap(([stream, last]) =>
      last <= since(stream)
        ? []
        : linesOf(record.outline(stream))
            .filter(({ step, site }) => step > since(stream) && stopsAt(site))
            .map(({ step }) => ({ stream, step })),
    );
  }

  #first(since: (stream: string) => number, after?: Hit['order']): Hit | undefined {
    return this.#steps(since)
      .flatMap(({ stream, step }): Hit[] => {
        const place = this.#seams.places.ofStep(stream, step);
        return place === undefined ? [] : [{ place, order: [this.#stretch(place), step] }];
      })
      .filter(({ order }) => after === undefined || isBefore(after, order))
      .reduce<Hit | undefined>(
        (first, hit) => (first !== undefined && isBefore(first.order, hit.order) ? first : hit),
        undefined,
      );
  }

  /** Which of the run's stretches `place` is in. */
  #stretch({ moment }: Place): number {
    const stretches = stretchesOf(this.#seams.moments());
    const its = stretchOf(stretches, moment);
    return its === undefined ? stretches.length : stretches.indexOf(its);
  }

  #order(place: Place): Hit['order'] {
    const step = place.step ?? this.#seams.moments()[place.moment]?.step ?? -1;
    return [this.#stretch(place), step];
  }
}
