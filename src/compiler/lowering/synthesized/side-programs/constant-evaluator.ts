/**
 * The constant evaluator (checker surface/declared/constants/constant-evaluator.ts; §5.1,
 * orm-foundations design §2): a value's whole body, a top-level constant's initializer or an
 * annotation's value, lowered into a side program as a function of no parameters
 * (side-lowering.ts), run by the runner the app gives (definition/run/side-programs.ts), and what
 * it gave read back as a form (result-forms.ts), or the failure it ended with.
 *
 * - **Lowered while the program is checked**: lowering asks the checker for each body as it reaches
 *   it, which checks it then, so a value reaching back to the constant computing is a cycle of the
 *   checker's own (5027).
 * - **Not folded**: what the run gives is read back by the entries the side program numbered, so
 *   each instance keeps its own (tables/folding/).
 * - **Sharing what the snapshot's other values lowered**: one snapshot's values reach mostly the same
 *   functions, so the evaluator keeps what each program lowered for those after it
 *   (tables/kept/snapshot-lowering.ts), and with each kept entry its written JavaScript, which
 *   the runner is handed with the program (`SideProgram.written`). 60 tables with a query each
 *   lowered and wrote 25,000 functions, 2,200 of them distinct.
 * - **Memoized by request**: a side program's run is derived from its Definition, the call and its
 *   arguments among it, so it is keyed by its bytes' hash (the run tables' hash, a program's
 *   identity, leaves its code out, so it can't tell two calls apart), with no location in them
 *   (`requestKey`): an edit that only moves the code, a line added above it in its module or one it
 *   reads, runs nothing again. A value's own body is code of its run, so keyed with its locations
 *   every constant below an added line would run again. An editor checking the program again after
 *   an edit lowers the call afresh, for its new checker, and reads back the value it already has.
 *   Lowering is cheap next to compiling and running, and a checker's instances aren't the same
 *   objects after an edit, so the bytes are the key.
 * - **A run that printed a trace stands where its code stood**: a trace is all a run gives of
 *   where its code is (`SideEnd.traced`), in an `Error` it made or in its failure, and it names
 *   lines and columns. Such a run is kept with those its code cited (`KeptRun.cited`), and a
 *   program citing others runs again, under a key holding them too, so a trace always names the
 *   source as it is; few runs print one. The entry under the code alone thus answers for the
 *   locations of whoever asked first, which its key doesn't hold: it is read only by comparing
 *   them. Carrying a failure's frames to print them where they are read was rejected: an `Error` a
 *   value holds has its trace as text already, so the second key would stay, beside a second
 *   printer of traces.
 * - **Kept as checking's results are**: the runs are a table of the checker's entries, so the
 *   constant asking for one reads it, the next snapshot takes it over where a constant of its asks
 *   for it again, and one nothing asks for goes with its snapshot. A memo of the evaluator's own,
 *   keyed by the same hash, was rejected: it outlives every snapshot, so an editor's grows by a run
 *   with each edit to what a call runs.
 * - **A run's entry holds no program**: an entry keeps the context it was asked in, to be computed
 *   again where what it read has changed; a run reads nothing, so it stands for as long as a
 *   constant asks for it and is computed once, as it is asked. Its context (`AskedRun`) therefore
 *   lets go of the program as the run takes it: kept, every constant's whole program (2.5 MB
 *   of a table's) stayed until the check ended, and a module of 480 tables ran out of heap. A
 *   `WeakRef` was rejected: what one refers to is kept until the job reading it ends, and a check
 *   is one job.
 * - **A reach holding a mistake runs nothing**: only lowering knows every function the call reaches,
 *   those its arguments' values hold among them; so before it names a declaration by its key, and
 *   as it reads each body, before writing any of it, it asks the checker whether the item's code
 *   holds no error (`CheckedClean`, `LoweringOptions.checkedClean`), and stops at one that doesn't
 *   (`LoweredMistake`); and once all is lowered, whether anything the value reached does
 *   (`holdsWhole`). Either way the call runs nothing: the mistake is reported where it is, and the
 *   call reports nothing more.
 */

import { definitionBytes } from '../../../../definition/definition.ts';
import { contentHash } from '../../../../definition/formats/binary-format.ts';
import type { LiveEnd } from '../../../../definition/run/live-ends.ts';
import type { SideProgram, SideProgramRunner } from '../../../../definition/run/side-programs.ts';
import type { Definition } from '../../../../definition/tables/index.ts';
import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import { positionIn } from '../../../../foundation/text/line-map.ts';
import type {
  ConstantEvaluation,
  ConstantEvaluator,
  ConstantEvaluatorOf,
} from '../../../checker/surface/declared/constants/constant-evaluator.ts';
import { LoweredMistake } from '../../declared-types.ts';
import { SnapshotLowering } from '../../tables/kept/snapshot-lowering.ts';
import { resultForm } from './result-forms.ts';
import { resultOfSideCall } from './side-calls.ts';
import { type LoweredSide, lowerSideProgram } from './side-lowering.ts';

/**
 * The evaluator of every checker it is made for, running each call on `runner`; `observe` is called
 * with the key of each function entry a call's program lowers itself, a seam for tests to count.
 * The revision's own seam (`Entries` `observe`, by table and key) doesn't count them: a program's
 * own call is logged in no entry, nor is an entry lowered again beside reads logged already.
 */
export function constantEvaluatorOf(
  runner: SideProgramRunner,
  observe?: (key: string) => void,
): ConstantEvaluatorOf {
  return (checker, entries) => {
    const runs = entries.table({
      name: 'constant runs',
      compute: (_request: string, asked: AskedRun): KeptRun => {
        const program = asked.program ?? unreachable('A run is computed once, as it is asked.');
        asked.program = undefined;
        const [ran] = runner.run(program);
        const { end, traced } = ran ?? unreachable('A side program of one start has one end.');
        return { end, cited: traced ? asked.cited : undefined };
      },
    });
    const snapshot = new SnapshotLowering(entries);
    const evaluate: ConstantEvaluator['evaluate'] = ({ owner, checkedClean }) => {
      const call = { kind: 'value', owner } as const;
      const lowered = loweredUnlessMistaken(() =>
        lowerSideProgram(checker, () => [call], { fold: false, checkedClean, snapshot, observe }),
      );
      const result = lowered && resultOfSideCall(lowered.lowering, call);
      if (lowered === undefined || result === undefined || !checkedClean.holdsWhole()) {
        return { reachesMistake: true };
      }
      const { program, lowering } = lowered;
      const { code, cited } = requestKey(program.definition);
      const first = runs.get(code, { program, cited });
      const { end } =
        first.cited === undefined || first.cited === cited
          ? first
          : runs.get(`${code}:${cited}`, { program, cited });
      return evaluation(end, (value) =>
        resultForm(lowering, program.definition.functionKeys, value, result),
      );
    };
    return { evaluate };
  };
}

/**
 * The program a run is asked with, which the run takes from its entry's context (the banner), and
 * the locations its code cites (`requestKey`).
 */
interface AskedRun {
  program: SideProgram | undefined;
  readonly cited: string;
}

/** How a run ended, and the locations its code cited if it printed a trace, which names them. */
interface KeptRun {
  readonly end: LiveEnd;
  readonly cited: string | undefined;
}

/** What `lower` lowers; undefined where it meets code checking found a mistake in. */
function loweredUnlessMistaken(lower: () => LoweredSide): LoweredSide | undefined {
  try {
    return lower();
  } catch (error) {
    if (error instanceof LoweredMistake) {
      return undefined;
    }
    throw error;
  }
}

/** Where the code's key reads no location: they stand beside the bytes (`requestKey`). */
const nowhere = { start: 0, end: 0 };

/**
 * What a run of `definition` is memoized by: its `code`, the bytes with no location (a span and a
 * module's line starts are all of one a Definition holds: no name spells a place,
 * tables/instances/instance-keys.ts), and the locations its functions cite, each a line and a
 * column of its module, as a trace prints one (the banner).
 */
function requestKey(definition: Definition): { readonly code: string; readonly cited: string } {
  const cited = definition.functions.map((each) => {
    const { lineStarts } =
      definition.modules[each.module] ?? unreachable('A function has a module.');
    const spans = each.kind === 'code' ? [each.span, ...each.spans] : [each.span];
    return spans.flatMap(({ start, end }) =>
      [start, end].flatMap((offset) => {
        const { line, column } = positionIn(lineStarts, offset);
        return [line, column];
      }),
    );
  });
  const unlocated = {
    ...definition,
    modules: definition.modules.map((module) => ({ ...module, lineStarts: [0] })),
    functions: definition.functions.map((each) =>
      each.kind === 'code'
        ? { ...each, span: nowhere, spans: each.spans.map(() => nowhere) }
        : { ...each, span: nowhere },
    ),
  };
  const positions = new TextEncoder().encode(JSON.stringify(cited));
  return { code: contentHash(definitionBytes(unlocated)), cited: contentHash(positions) };
}

/** What a run's `end` gives: its value read back by `read`, or its failure. */
function evaluation(
  end: LiveEnd,
  read: (value: Extract<LiveEnd, { kind: 'finished' }>['value']) => ConstantEvaluation,
): ConstantEvaluation {
  switch (end.kind) {
    case 'finished':
      return read(end.value);
    case 'failed':
      return { failure: end.failure };
    default:
      return unreachable('A value the build computes is simple code, which ends as it returns.');
  }
}
