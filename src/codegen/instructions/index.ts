/**
 * Each instruction as one line of JavaScript (../entry.ts), one emitter per kind.
 *
 * - **Registers are locals,** named as the entry spells them (../registers/names.ts). A value is
 *   held as the runtime represents it in memory (definition/values/values.ts); a handle is the
 *   runtime object itself.
 * - **Holders** (docs/arch/definition.md, "Holders"): a register's lifetime class says what keeping
 *   one takes (definition/tables/type-facts.ts `lifetimeOf`): a counted value is held and let go of
 *   by the runtime, which lets go of what loses its last holder, and a write changes it in place
 *   only while it has one; a plain value needs neither. A construction's new value is built held
 *   by its register, so no hold follows it.
 * - **Places and cells** have a module of their own (places.ts).
 * - **Control** goes through the `Edges` the entry hands each line (../control/edges.ts), so a
 *   printer never knows whether its entry jumps through `pc` or is structured; an entry running on
 *   its frame record (async today) saves its registers to it at a `park` and returns.
 */

import { type Building, builtTypeOf } from '../../definition/analysis/built-types.ts';
import type { Instruction, InstructionOf } from '../../definition/instructions/instruction.ts';
import type { Register } from '../../definition/operands.ts';
import { isSlot } from '../../definition/tables/dictionaries.ts';
import { startsExecution } from '../../definition/tables/functions.ts';
import { type Handlers, handlerOf } from '../../foundation/structures/kind-table.ts';
import { unreachable } from '../../foundation/structures/unreachable.ts';
import { type Edges, when } from '../control/edges.ts';
import { spending } from '../control/fuel.ts';
import { builtInPlace, constantExpression, literal } from '../literal.ts';
import { callLine } from './calls.ts';
import { closureLiteral, operandRead, slotRead } from './dictionaries.ts';
import type { EntryScope } from './entry-scope.ts';
import {
  assigned,
  builtInto,
  type HolderScope,
  held,
  holdsCounted,
  letGoOf,
  movedOut,
  owns,
} from './holders.ts';
import { placeEmitters, transientEnds } from './places.ts';
import { primitiveExpressions } from './primitives.ts';

/**
 * The type entry a value built in `dst` is: the one its slot reads where the entry is shared, else
 * the one `dst`'s type names (validation holds it to a struct or an enum).
 */
function builtType(scope: EntryScope, built: Building): string {
  const type = builtTypeOf(scope.entry.registers[built.dst], built);
  if (type === undefined) {
    return unreachable(`Register ${String(built.dst)} names no entry.`);
  }
  return operandRead(scope, type, scope.spell.type);
}

/** The registers `values` as an array's elements. */
function listed(values: readonly string[]): string {
  return `[${values.join(', ')}]`;
}

/** A new variant `variant` of the enum entry `type`, holding `fields`, `into` its last argument (`builtInto`). */
function variantOf(type: string, variant: string, fields: readonly string[], into: string): string {
  return `variant(${type}, ${variant}, ${listed(fields)}${into})`;
}

/** The line of an instruction building `dst` as `expression`, what it moved in moved out of. */
function building<Built extends Instruction & { readonly dst: Register }>(
  expression: (scope: EntryScope, built: Built) => string,
) {
  return (scope: EntryScope, built: Built, at: number): string =>
    assigned(scope, built.dst, expression(scope, built), movedOut(scope, built, at));
}

/** Each kind's line, of the instruction at `at`. */
const emitters: Handlers<EntryScope, Instruction, [at: number, edges: Edges], string> = {
  // The pool's own; or, `fresh` in a counted register, a value of the register's own: built
  // where it stands when small, else the copy `fresh` walks. Any other register's value is copied
  // by every write.
  constant: (scope, i) => {
    const anew = i.fresh === true && holdsCounted(scope, i.dst);
    const inPlace =
      anew && !isSlot(i.constant)
        ? builtInPlace(scope.constants[i.constant], scope.spell.type)
        : undefined;
    if (inPlace !== undefined) {
      return `${spending(inPlace.units)} ${assigned(scope, i.dst, inPlace.text, '')}`;
    }
    const pooled = operandRead(scope, i.constant, (constant) =>
      constantExpression(scope.constants, constant, scope.spell.constant),
    );
    return assigned(scope, i.dst, anew ? `fresh(${pooled})` : pooled, '');
  },
  move: building((scope, i) => scope.nameOf(i.src)),
  copy: (scope, i) =>
    i.cause === 'clone'
      ? assigned(scope, i.dst, clonedRead(scope, i.dst, i.src), '')
      : assigned(scope, i.dst, scope.nameOf(i.src), held(scope, i.dst)),
  tuple: building(
    (scope, i) => `tuple(${listed(i.elements.map(scope.nameOf))}${builtInto(scope, i.dst)})`,
  ),
  struct: building(
    (scope, i) =>
      `struct(${builtType(scope, i)}, ${listed(i.fields.map(scope.nameOf))}${builtInto(scope, i.dst)})`,
  ),
  // Its fields are stored one by one (definition/instructions/data.ts).
  blankStruct: (scope, i) =>
    assigned(scope, i.dst, `struct(${builtType(scope, i)}, []${builtInto(scope, i.dst)})`, ''),
  variant: building((scope, i) =>
    variantOf(
      builtType(scope, i),
      operandRead(scope, i.variant, String),
      i.fields.map(scope.nameOf),
      builtInto(scope, i.dst),
    ),
  ),
  intoUnion: building((scope, i) => {
    const { placement } = i;
    const [value, into] = [scope.nameOf(i.src), builtInto(scope, i.dst)];
    switch (placement.kind) {
      case 'itself':
        return value;
      case 'member':
        return variantOf(builtType(scope, i), String(placement.variant), [value], into);
      default:
        // A union's variants, or a slot's placement, which only the run tells apart.
        return `intoUnion(${value}, ${operandRead(scope, placement, literal)}, ${builtType(scope, i)}${into})`;
    }
  }),
  literalOf: (scope, i) => `${scope.nameOf(i.dst)} = literalOf(${scope.nameOf(i.src)});`,
  array: building((scope, i) => {
    const counted = holdsCounted(scope, i.dst);
    const items = i.elements.map((element) =>
      element.spread
        ? `...items(${scope.nameOf(element.value)}, ${counted})`
        : scope.nameOf(element.value),
    );
    return `array(${listed(items)}${builtInto(scope, i.dst)})`;
  }),
  map: building((scope, i) => {
    const counted = holdsCounted(scope, i.dst);
    const entries = i.entries.map((entry) =>
      entry.kind === 'spread'
        ? `...entries(${scope.nameOf(entry.value)}, ${counted})`
        : `[${scope.nameOf(entry.key)}, ${scope.nameOf(entry.value)}]`,
    );
    return `mapOf([${entries.join(', ')}]${builtInto(scope, i.dst)})`;
  }),
  // The collection's holder becomes `dst`'s: the same value, or the copy `owned` made of it.
  append: building((scope, i) => `append(${scope.nameOf(i.collection)}, ${scope.nameOf(i.item)})`),
  appendEntry: building(
    (scope, i) =>
      `appendEntry(${scope.nameOf(i.collection)}, ${scope.nameOf(i.key)}, ${scope.nameOf(i.value)}, ${holdsCounted(scope, i.dst)})`,
  ),
  closure: building((scope, i) =>
    closureLiteral(scope, i.instance, i.captures.map(scope.nameOf).join(', '), i.dst),
  ),
  currentClosure: (scope, i) => `${scope.nameOf(i.dst)} = cl;`,
  tupleItem: (scope, i) => `${scope.nameOf(i.dst)} = ${scope.nameOf(i.src)}.elements[${i.index}];`,
  structField: (scope, i) =>
    `${scope.nameOf(i.dst)} = ${scope.nameOf(i.src)}.fields[${operandRead(scope, i.field, String)}];`,
  variantField: (scope, i) => `${scope.nameOf(i.dst)} = ${scope.nameOf(i.src)}.fields[${i.field}];`,
  equal: (scope, i) =>
    `${scope.nameOf(i.dst)} = equal(${scope.nameOf(i.left)}, ${scope.nameOf(i.right)});`,
  not: (scope, i) => `${scope.nameOf(i.dst)} = !${scope.nameOf(i.src)};`,
  order: (scope, i) => {
    const operators = { less: '<', lessOrEqual: '<=', greater: '>', greaterOrEqual: '>=' };
    return `${scope.nameOf(i.dst)} = ${scope.nameOf(i.comparison)} ${operators[i.relation]} 0n;`;
  },
  ...placeEmitters,
  primitive: (scope, i) =>
    `${scope.nameOf(i.dst)} = ${primitiveExpressions[i.op](i.operands.map(scope.nameOf))};`,
  contextConstant: (scope, i, _, edges) =>
    `${scope.nameOf(i.dst)} = contextConstant(${literal(i.name)}); ${when(`${scope.nameOf(i.dst)} !== undefined`, `${held(scope, i.dst)} ${edges.to(i.target)}`)}`,
  makeContextConstant: (scope, i) =>
    `makeContextConstant(${literal(i.name)}, ${scope.nameOf(i.value)});`,
  jump: (_, i, __, edges) => edges.to(i.target),
  branch: (scope, i, __, edges) => edges.branch(scope.nameOf(i.condition), i.whenTrue, i.whenFalse),
  switch: (scope, i, __, edges) => {
    const variant = `${scope.nameOf(i.value)}.variant`;
    const position = i.order === undefined ? variant : `${slotRead(scope, i.order)}[${variant}]`;
    return edges.dispatch(position, i.targets, i.otherwise);
  },
  return: (scope, i) => {
    const counted = i.releasing.map(scope.nameOf);
    const value = scope.nameOf(i.value);
    const released = (also: readonly string[]) =>
      counted.length + also.length === 0 ? '' : `letGo(${[...counted, ...also].join(', ')}); `;
    const returned = `${released([])}${transientEnds(scope)}return ${value};`;
    if (!scope.onFrames) {
      return returned;
    }
    // A call stopping as it is disposed returns into no future: its value goes with the exit's.
    const stopping = `${released(owns(scope, i.value) ? [value] : [])}${transientEnds(scope)}return STOPPED;`;
    return `if (frame.stopping) { ${stopping} } ${returned}`;
  },
  unreachable: () => 'throw unreachableHere();',
  call: (scope, i) => callLine(scope, i),
  currentCall: (scope, i) =>
    `${scope.nameOf(i.dst)} = ${startsExecution(scope.entry) ? 'frame.execution' : 'currentExecution()'};`,
  given: (scope, i, __, edges) =>
    when(`${scope.nameOf(i.parameter)} !== undefined`, edges.to(i.target)),
  rebound: (scope, i, _, edges) => {
    const passed = i.arguments.map(scope.nameOf).join(', ');
    // The register holds an answer only where a bound function gives one, never the marker of none.
    return `if (!started) { const answer = rebound(${scope.spell.function(scope.index)}, [${passed}]); if (answer !== NOT_REBOUND) { ${scope.nameOf(i.dst)} = answer; ${edges.to(i.landing)} } }`;
  },
  // A stop goes on past the line, so it never falls through.
  park: (_, i, at, edges) =>
    `if (frame.stopping) { ${edges.away(i.stop)} } frame.parkedAt = ${at}; ${edges.parked()}`,
  stopped: () => 'return STOPPED;',
  letGo: (scope, i, at) => letGoOf(scope, i.registers, at),
};

/** `instruction`, at `at` of the entry `scope` emits, as a line going on through `edges`. */
export function emitInstruction(
  scope: EntryScope,
  instruction: Instruction,
  at: number,
  edges: Edges,
): string {
  return handlerOf(emitters, instruction)(scope, instruction, at, edges);
}

/** The line every park of `scope`'s entry leaves through: it saves the registers and returns. */
export function parking(scope: EntryScope): string {
  const saved = scope.entry.registers.map((_, index) => scope.nameOf(index)).join(', ');
  return `frame.registers = [${saved}]; return PARKED;`;
}

/**
 * The line a frame parked at `park` resumes at, which takes the position its wait was decided for,
 * then falls into the instruction after the `park`.
 */
export function resumed(scope: EntryScope, park: InstructionOf<'park'>, edges: Edges): string {
  const decision = scope.nameOf(park.dst);
  return `${decision} = frame.decision; frame.decision = undefined; ${when(`${decision} === STOP`, edges.to(park.stop))}`;
}

/**
 * What `dst` reads as `clone`'s holder of the value in `src`: a counted one through `cloned`, which
 * gives the value held once more, or in a test build a copy of its own (proposal 25B, rule 3).
 */
function clonedRead(scope: HolderScope, dst: Register, src: Register): string {
  return holdsCounted(scope, dst) ? `cloned(${scope.nameOf(src)})` : scope.nameOf(src);
}
