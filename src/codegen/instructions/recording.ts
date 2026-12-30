/**
 * The hooks a recording build's code tells its record through (docs/arch/codegen.md, "Recording"),
 * each a call on the run's recorder (runtime/run/compiled/recording/recorder.ts), `rec` in an
 * entry, of the entry's frame, `F`.
 *
 * - **A program records where one of its entries is told statement by statement**
 *   (definition/run/written-entries.ts `isToldByStatement`). Then every entry a
 *   trace would show tells its frame: one told by statement its statements and what they wrote
 *   too, any other its frame alone.
 * - **`rec` is read in each entry,** not once for the program: an entry's text is kept for the
 *   programs sharing it (../written-functions.ts), and one written for a program that records must
 *   run in one that doesn't.
 * - **A plain entry tells its own beginning and return.** One on a frame record tells its
 *   beginning the first time its code runs; the run tells the rest, since its code runs once per
 *   resumption and ends by parking, returning, stopping or a panic (executions/executions.ts).
 * - **A variable is told where it is written,** after the instruction that wrote its register, or
 *   wrote through a place or a reference rooted at it, or called with a reference to it or after a
 *   closure captured its cell, each of which may have. Comparing every variable with what it held
 *   after every statement was rejected: it walks every collection each statement.
 * - **Registers keep one name each** in a program that records (registers/names.ts): a variable is
 *   read after the instruction writing it, when a register sharing its name may hold another's.
 */

import { writtenGoingOn } from '../../definition/instructions/effects.ts';
import { endsBlock, type Instruction } from '../../definition/instructions/instruction.ts';
import type { Register } from '../../definition/operands.ts';
import { isToldByStatement } from '../../definition/run/written-entries.ts';
import type { CodeFunction } from '../../definition/tables/functions.ts';
import type { Definition } from '../../definition/tables/index.ts';
import { hasRole } from '../../definition/tables/type-facts.ts';
import { memo } from '../../foundation/structures/memo/index.ts';
import type { EntryScope, Records } from './entry-scope.ts';

const recordingPrograms = new WeakMap<Definition, boolean>();

/** Whether `definition` is a recording build's: one of its entries is told by statement. */
export function isRecording(definition: Definition): boolean {
  return memo(recordingPrograms, definition, () => definition.functions.some(isToldByStatement));
}

/** What `entry` of `definition` tells; nothing in a program that doesn't record. */
export function recordsOf(definition: Definition, entry: CodeFunction): Records | undefined {
  // The language's own machinery and a widened function value's wrapper have no frame, as no
  // trace shows one (definition/tables/functions.ts): a call of a wrapper is its function's own.
  const silent = entry.untraced === true || entry.wrapping === true;
  if (!isRecording(definition) || silent) {
    return undefined;
  }
  return isToldByStatement(entry) ? 'statements' : 'frame';
}

type RecordScope = Pick<EntryScope, 'entry' | 'index' | 'onFrames' | 'nameOf' | 'spell' | 'types'>;

/** The lines beginning the frame of `scope`'s entry, after its registers are declared. */
export function frameBegun(scope: RecordScope & Pick<EntryScope, 'records'>): string[] {
  const { entry, index, onFrames, nameOf, spell, records } = scope;
  if (records === undefined) {
    return [];
  }
  const inputs = `[${entry.parameters.map((_, at) => nameOf(at)).join(', ')}]`;
  const called = `${spell.function(index)}, ${inputs}, ${String(records === 'statements')}`;
  const given = entry.parameters.length + entry.captures.length;
  const told = variablesOf(entry)
    .filter(({ register }) => register < given)
    .map((variable) => variableTold(scope, variable));
  if (!onFrames) {
    return ['  const rec = rt.recorder;', `  const F = rec.enter(${called});`, ...indented(told)];
  }
  // Its code runs again at each resumption: its frame begins the first time alone.
  return [
    '  const rec = rt.recorder;',
    `  const F = frame.parkedAt === undefined ? rec.start(frame.execution, ${called}) : rec.frame(frame.execution);`,
    ...(told.length === 0 ? [] : [`  if (frame.parkedAt === undefined) { ${told.join(' ')} }`]),
  ];
}

function indented(lines: readonly string[]): string[] {
  return lines.map((line) => `  ${line}`);
}

/** `value`, the expression a plain entry of `scope` returns, told as its frame's return. */
export function returnTold(scope: Pick<EntryScope, 'records' | 'onFrames'>, value: string): string {
  return scope.records === undefined || scope.onFrames ? value : `rec.leave(F, ${value})`;
}

/** What goes before a call's line: that its author wrote it, where lowering says so. */
export function callAnnounced(
  scope: Pick<EntryScope, 'records'>,
  call: { readonly written?: true | undefined },
): string {
  return scope.records === 'statements' && call.written === true ? 'rec.calls(F); ' : '';
}

/** The line of a `statement` at `at`. */
export function statementTold(at: number): string {
  return `rec.step(F, ${at});`;
}

interface Variable {
  /** Its position among its entry's variables, which the record names it by. */
  readonly at: number;
  readonly register: Register;
}

function variablesOf(entry: CodeFunction): Variable[] {
  return (entry.variables ?? []).map(({ register }, at) => ({ at, register }));
}

/** Whether `register` of `scope`'s entry holds a variable's cell, not its value. */
function holdsCell({ entry, types }: Pick<EntryScope, 'entry' | 'types'>, register: Register) {
  const type = entry.registers[register]?.type;
  return type?.kind === 'named' && hasRole(types, type.type, 'cell');
}

/** Tells `variable` as it stands: through its cell or its reference, where it lives in one. */
function variableTold(scope: RecordScope, { at, register }: Variable): string {
  return `rec.${readingOf(scope, register)}(F, ${at}, ${scope.nameOf(register)});`;
}

/** The recorder's hook reading what `register`, a variable's, holds of it. */
function readingOf(scope: RecordScope, register: Register): 'reference' | 'cell' | 'set' {
  if (scope.entry.registers[register]?.type.kind === 'reference') {
    return 'reference';
  }
  return holdsCell(scope, register) ? 'cell' : 'set';
}

/**
 * What goes after each instruction of `scope`'s entry, of the person's code: each variable the
 * instruction may have written (the banner), told as it stands.
 */
export function changesTold(scope: RecordScope): (instruction: Instruction) => string {
  const { entry } = scope;
  const variables = new Map(variablesOf(entry).map((variable) => [variable.register, variable]));
  const isVariable = (register: Register) => variables.has(register);
  const roots = referredVariables(entry, isVariable);
  const captured = capturedVariables(scope, isVariable);
  const told = (registers: Iterable<Register>) =>
    [...new Set(registers)]
      .flatMap((register) => {
        const variable = variables.get(register);
        return variable === undefined ? [] : [` ${variableTold(scope, variable)}`];
      })
      .join('');
  return (instruction) => {
    switch (instruction.kind) {
      case 'store':
        return told([instruction.place.root.register]);
      case 'endLend':
        return told([roots.get(instruction.reference) ?? instruction.reference]);
      case 'call': {
        const passed = instruction.arguments.flatMap((each) =>
          each.kind === 'omitted' ? [] : [each.register],
        );
        return told([
          ...passed.flatMap((each) => roots.get(each) ?? []),
          ...captured,
          instruction.dst,
        ]);
      }
      default:
        // Nothing follows the line of an instruction control never goes on from, nor a `park`'s,
        // whose frame resumes at a line of its own.
        return endsBlock(instruction) || instruction.kind === 'park'
          ? ''
          : told(writtenGoingOn(entry, instruction));
    }
  };
}

/**
 * The variable each reference register of `entry` refers into, over the whole entry, whatever the
 * order its instructions run in.
 */
function referredVariables(entry: CodeFunction, isVariable: (register: Register) => boolean) {
  const roots = new Map<Register, Register>();
  for (const each of entry.instructions) {
    if (
      (each.kind === 'reference' || each.kind === 'lend') &&
      isVariable(each.place.root.register)
    ) {
      roots.set(each.kind === 'lend' ? each.into : each.dst, each.place.root.register);
    }
  }
  return roots;
}

/**
 * The variables a closure of `scope`'s entry took the cell of, which any call may write: each
 * cell variable a captured register may hold, through however many copies and moves, wherever
 * they stand in the entry.
 */
function capturedVariables(scope: RecordScope, isVariable: (register: Register) => boolean) {
  const sources = new Map<Register, Register[]>();
  const reached: Register[] = [];
  for (const each of scope.entry.instructions) {
    if (each.kind === 'copy' || each.kind === 'move') {
      sources.set(each.dst, [...(sources.get(each.dst) ?? []), each.src]);
    } else if (each.kind === 'closure') {
      reached.push(...each.captures);
    }
  }
  const seen = new Set<Register>();
  for (let next = reached.pop(); next !== undefined; next = reached.pop()) {
    if (!seen.has(next)) {
      seen.add(next);
      reached.push(...(sources.get(next) ?? []));
    }
  }
  return new Set([...seen].filter((from) => isVariable(from) && holdsCell(scope, from)));
}
