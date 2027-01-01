/**
 * A run as the playground's timeline draws one, for a still picture of it: a lane per call, and
 * what each did over time. Times are in units of the run's own `length`, so a picture is written in
 * whole numbers whatever its width.
 *
 * A lane whose own calls the picture draws is `lives` with short `runs`. A lane drawn without
 * them is one stretch, thick from its start to its answer, though it may only wait for somebody:
 * at this size a thin line between two marks would not read as a call at all.
 */

/** A stretch of a lane: it runs, it waits, it undoes a finished step, or the call is alive. */
export type SegmentKind = 'runs' | 'waits' | 'undoes' | 'lives';

/** A moment of a lane: a save, a question to the outside, and how a call ended. */
export type MarkKind = 'saved' | 'asked' | 'done' | 'failed' | 'undone' | 'withdrawn';

type Segment = readonly [kind: SegmentKind, from: number, to: number];

export interface Lane {
  readonly name: string;
  /** How deep under the first lane its call is: its caller is the nearest shallower lane above. */
  readonly depth: number;
  readonly segments: readonly Segment[];
  readonly marks: readonly (readonly [kind: MarkKind, at: number])[];
  /** When its caller reached for it, once for each of its visits. */
  readonly calledAt?: readonly number[];
  /** When each visit's answer reached its caller; none where a visit was withdrawn. */
  readonly answeredAt?: readonly number[];
  /** Words beside the lane. */
  readonly note?: readonly [at: number, text: string];
}

export interface Run {
  readonly length: number;
  readonly ticks: readonly (readonly [at: number, label: string])[];
  readonly lanes: readonly Lane[];
  /** Where the run stands: what follows is drawn faint. Without it, the whole run is past. */
  readonly now?: number;
}

/** A line between a caller's row and the row it called: the call going out, or its answer coming back. */
export interface Crossing {
  readonly way: 'out' | 'back';
  readonly caller: number;
  readonly called: number;
  readonly from: number;
  readonly to: number;
}

/** The lines between a run's lanes: each visit of a lane is entered when it starts and left when it ends. */
export function crossingsOf({ lanes }: Run): readonly Crossing[] {
  return lanes.flatMap((lane, called) => {
    const caller = lanes.findLastIndex(({ depth }, row) => row < called && depth < lane.depth);
    const visits = visitsOf(lane);
    const crossing = (way: Crossing['way'], from: number, to: number): Crossing => ({
      way,
      caller,
      called,
      from,
      to,
    });
    return [
      ...(lane.calledAt ?? []).map((at, visit) => crossing('out', at, startOf(visits, visit))),
      ...(lane.answeredAt ?? []).map((at, visit) => crossing('back', endOf(visits, visit), at)),
    ];
  });
}

/** A lane's visits: the whole time its call is alive where it says so, else each stretch of it. */
function visitsOf({ segments }: Lane): readonly Segment[] {
  const alive = segments.filter(([kind]) => kind === 'lives');
  return alive.length > 0 ? alive : segments;
}

function visitAt(visits: readonly Segment[], visit: number): Segment {
  const found = visits[visit];
  if (found === undefined) {
    throw new Error(`A lane is called or answered ${visit + 1} times, and drawn fewer.`);
  }
  return found;
}

const startOf = (visits: readonly Segment[], visit: number) => visitAt(visits, visit)[1];
const endOf = (visits: readonly Segment[], visit: number) => visitAt(visits, visit)[2];
