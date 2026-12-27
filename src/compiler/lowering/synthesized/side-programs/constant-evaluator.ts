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
 *   identity, leaves its code out, so it can't tell two calls apart), each location its code cites
 *   read as the line and column a trace prints (`requestKey`): a run gives nothing else of where
 *   its code stands, so an edit that leaves the code and its lines and columns as they were, after
 *   it or on a line above it, runs nothing again. A value's own body is code of its run, so keyed
 *   by offsets every constant below a keystroke would run again. An editor checking the program
 *   again after an edit lowers the call afresh, for its new checker, and reads back the value it
 *   already has. Lowering is cheap next to compiling and running, and a checker's instances aren't
 *   the same objects after an edit, so the bytes are the key.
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
 *   as it reads each body, before writing any of it, it asks the checker whether everything checked
 *   for the constant holds no error (`CheckedClean`, `LoweringOptions.checkedClean`), and stops at
 *   one that doesn't (`LoweredMistake`), so the call runs nothing. The mistake is reported where it is, and
 *   the call reports nothing more.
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
      compute: (_request: string, asked: AskedRun): LiveEnd | undefined => {
        const program = asked.program ?? unreachable('A run is computed once, as it is asked.');
        asked.program = undefined;
        return runner.run(program)[0];
      },
    });
    const snapshot = new SnapshotLowering(entries);
    const evaluate: ConstantEvaluator['evaluate'] = ({ owner, checkedClean }) => {
      const call = { kind: 'value', owner } as const;
      const lowered = loweredUnlessMistaken(() =>
        lowerSideProgram(checker, () => [call], { fold: false, checkedClean, snapshot, observe }),
      );
      const result = lowered && resultOfSideCall(lowered.lowering, call);
      if (lowered === undefined || result === undefined) {
        return { reachesMistake: true };
      }
      const { program, lowering } = lowered;
      const end = runs.get(requestKey(program.definition), { program });
      return evaluation(end, (value) =>
        resultForm(lowering, program.definition.functionKeys, value, result),
      );
    };
    return { evaluate };
  };
}

/** The program a run is asked with, which the run takes from its entry's context (the banner). */
interface AskedRun {
  program: SideProgram | undefined;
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

/** Where the key reads no location: its positions stand beside the bytes (`requestKey`). */
const nowhere = { start: 0, end: 0 };

/**
 * The key a run of `definition` is memoized by: its bytes with no location, then each location its
 * functions cite as a line and a column of its module, as a trace prints one (the banner).
 */
function requestKey(definition: Definition): string {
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
  return `${contentHash(definitionBytes(unlocated))}:${contentHash(positions)}`;
}

/** What a run's `end` gives: its value read back by `read`, or its failure. */
function evaluation(
  end: LiveEnd | undefined,
  read: (value: Extract<LiveEnd, { kind: 'finished' }>['value']) => ConstantEvaluation,
): ConstantEvaluation {
  switch (end?.kind) {
    case 'finished':
      return read(end.value);
    case 'failed':
      return { failure: end.failure };
    default:
      return unreachable('A value the build computes is simple code, which ends as it returns.');
  }
}
