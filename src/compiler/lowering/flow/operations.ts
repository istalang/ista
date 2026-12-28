/**
 * Each operation of a flow as the instructions it is (writer.ts), one writer per kind.
 *
 * - `compute` and `make` build their value with the helpers synthesized code builds with; a
 *   `none` is the constant `null` put in the optional (or union, or `any`) it is made for. What a
 *   construction is built of is moved in, or copied where read again (`CodeWriter.take`). `==`
 *   compares its sides as values of one type (`compareOperands`).
 * - A struct is built by its fields' names, whatever order its literal gives them in; its
 *   comprehension's parts are the fields its passes visit.
 * - A `copy` out of a variable at a name is the variable's value, read in place, and a `read`
 *   borrows a part (places/parts.ts), each held instead where something may change it before its
 *   last use (checker surface/flow/held-reads.ts); a copy into the field a key of several names names converts as
 *   the place is written (places/index.ts); any other is a move or copy into its own, or the
 *   conversion checking fitted.
 * - Calls are written by call-operations.ts, and an `await` parks on its wait (waits/index.ts).
 * - `keep` copies a held variable's value into its scope's array of its type, then lets go of it
 *   (§16); a scope ending lets go of those arrays instead.
 */

import type { Register } from '../../../definition/operands.ts';
import { wellKnown } from '../../../foundation/language/well-known/index.ts';
import type { HandlersBy } from '../../../foundation/structures/kind-table.ts';
import { unreachable } from '../../../foundation/structures/unreachable.ts';
import { isKeyedFit } from '../../checker/surface/body/checked-fit.ts';
import { equalityFit } from '../../checker/surface/body/equality-fit.ts';
import type { ConstantForm } from '../../checker/surface/declared/constants/constant-form.ts';
import {
  isNoneOf,
  literalTypeForm,
} from '../../checker/surface/declared/constants/literal-forms.ts';
import type { Operation, OperationOf, ValueId } from '../../checker/surface/flow/flow-ir.ts';
import { entriesOf, namedParts } from '../../checker/surface/flow/made-parts.ts';
import type { Type } from '../../checker/types/type/index.ts';
import { wellKnownArguments } from '../../checker/types/type/well-known.ts';
import type { SyntaxNode } from '../../syntax/tree/index.ts';
import type { NodeOf } from '../../syntax/tree/node.ts';
import type { AnchoredSpan } from '../../syntax/tree/positions.ts';
import type { CodeContext } from '../context.ts';
import { nestedSpanOf } from '../functions/bodies.ts';
import { closureOf, fittedIn } from '../functions/fits/index.ts';
import { constantValue } from '../tables/constants.ts';
import { arrayOf } from '../values/array-values.ts';
import { equal, negated, ordered } from '../values/operators.ts';
import { noneOf } from '../values/optionals.ts';
import { fieldsRead, structValue, tupleOf } from '../values/struct-values.ts';
import { variantAt } from '../values/variant-values.ts';
import { annotationValue } from './annotation-values.ts';
import { called, calledValue } from './call-operations.ts';
import { storeFields } from './field-loops/comprehensions.ts';
import { rootKindOf, writePlace } from './places/index.ts';
import { globalRead, loadBehind, partRead } from './places/parts.ts';
import { awaited } from './waits/index.ts';
import type { FlowWriter } from './writer.ts';

export const operationWriters: HandlersBy<'op', FlowWriter, Operation, [], void> = {
  compute: (writer, operation) =>
    writer.define(operation.into, computed(writer, operation), operation.site.span, operation),
  make: (writer, operation) =>
    writer.define(operation.into, made(writer, operation), operation.site.span, operation),
  copy: copied,
  read: (writer, operation) => {
    const { into, from, part, site } = operation;
    const read =
      part.kind === 'given'
        ? writer.waits.givenBy(from, site.span)
        : partRead(writer, { from, into, part }, site);
    writer.define(into, read, site.span, operation);
  },
  write: writePlace,
  call: called,
  callValue: calledValue,
  suspend: awaited,
  release: (writer, { values, namedReads, site, reason }) =>
    writer.context.code.letGo(
      writer.registersEnding([
        ...(reason === 'end' ? writer.endingAtScope(values) : values),
        ...writer.heldReadsEnding(namedReads),
      ]),
      site.span,
    ),
  unknown: ({ context }, { site }) =>
    unreachable(
      `A ${site.kind} at ${site.span.from} of module ${context.module}, which checking found a mistake in, is lowered.`,
    ),
};

function computed(
  writer: FlowWriter,
  { into, computation, operands, site }: OperationOf<'compute'>,
): Register {
  const { context } = writer;
  const { span } = site;
  const [first] = operands.map((operand) => writer.registerOf(operand));
  switch (computation.kind) {
    case 'constant':
      return constantOf(writer, computation.form, writer.typeOf(into), span);
    case 'equal':
      return compareOperands(writer, operands, site, computation.negated);
    case 'not':
      return negated(context, first as Register, span);
    case 'order':
      return ordered(context, span, first as Register, computation.relation);
    case 'typeValue': {
      const type = writer.typeOf(into);
      const form = literalTypeForm(type);
      return form === undefined
        ? unreachable(`An instantiation makes ${type.kind} a literal type.`)
        : constantOf(writer, form, type, span);
    }
    case 'annotation':
      return annotationValue(context, computation, writer.typeOf(into), span);
    default:
      return computation satisfies never;
  }
}

/** The constant `form`, of `type`: `null` where `None` is held is `none`. */
function constantOf(
  writer: FlowWriter,
  form: ConstantForm,
  type: Type,
  span: AnchoredSpan,
): Register {
  const { context } = writer;
  return isNoneOf(context.checker.typeRules, form, type)
    ? noneOf(context, type, span)
    : context.constant(constantValue(context, form), type, span);
}

/** How many plain items an array is built of where it stands, as one instruction (`madeConstant`). */
const fewItems = 8;

/**
 * The constant `form` a literal made, of `type`: its reader's own, a copy of the pool's built in
 * one walk; an array of a few numbers or texts is built of them where it stands, which a loop
 * making one runs faster than the walk.
 */
function madeConstant(
  context: CodeContext,
  form: ConstantForm,
  type: Type,
  span: AnchoredSpan,
): Register {
  const { code, tables } = context;
  const [item] = wellKnownArguments(context.checker, wellKnown.array, type) ?? [];
  if (
    form.kind === 'array' &&
    item !== undefined &&
    form.elements.length <= fewItems &&
    form.elements.every((element) => element.kind === 'primitive')
  ) {
    const items = form.elements.map((element) => ({
      value: context.constant(constantValue(context, element), item, span),
      spread: false,
    }));
    return arrayOf(context, items, type, span);
  }
  const constant = tables.constant(constantValue(context, form));
  return code.constant(constant, tables.types.reference(type), span, true);
}

function made(
  writer: FlowWriter,
  { into, made: what, parts, site }: OperationOf<'make'>,
): Register {
  const { context } = writer;
  const { code, tables } = context;
  const { span } = site;
  const type = writer.typeOf(into);
  if (what.kind === 'struct' || what.kind === 'handle') {
    return structMade(writer, type, { ...what, parts }, span);
  }
  if (what.kind === 'constant') {
    return madeConstant(context, what.form, type, span);
  }
  const registers = parts.map((part) => writer.registerOf(part));
  switch (what.kind) {
    case 'tuple':
      return tupleOf(context, registers, span);
    case 'array': {
      const items = registers.map((value, index) => ({
        value,
        spread: what.spreads.includes(index),
      }));
      return arrayOf(context, items, type, span);
    }
    case 'map': {
      const dst = code.allocate(tables.types.reference(type));
      code.emit({
        kind: 'map',
        span,
        dst,
        entries: entriesOf(registers, what.spreads).map((entry) =>
          entry.kind === 'spread'
            ? entry
            : { ...entry, key: code.take(entry.key, span), value: code.take(entry.value, span) },
        ),
      });
      return dst;
    }
    case 'variant': {
      const { type: enumType, variant } = what;
      return enumType.kind === 'nominal'
        ? variantAt(context, { type: enumType, variant, fields: registers }, span)
        : unreachable(`A variant of a ${enumType.kind} type is made.`);
    }
    case 'closure':
      return closureMade(writer, what.function.root, registers, type);
    case 'function': {
      // A requirement's witness converts to the requirement's type: a plain one of an async
      // requirement is made async by the wrapping entry of their pair (§6.4).
      const closed = context.closed(what.call);
      const from =
        what.call.kind === 'requirement' && closed.kind === 'function'
          ? context.checker.closureTypeOf(closed)
          : type;
      const named = { entry: tables.callIndex(closed), captures: [] };
      const value = closureOf(context, named, tables.types.reference(from), span);
      return fittedIn(context, { register: value, type: from }, type, span);
    }
    default:
      return what.kind satisfies never;
  }
}

/** The closure of the nested function `node`, of `type`, carrying `captures` (§6.4). */
function closureMade(
  writer: FlowWriter,
  node: SyntaxNode,
  captures: readonly Register[],
  type: Type,
): Register {
  const { context } = writer;
  if (node.kind !== 'Lambda' && node.kind !== 'FunctionDeclaration') {
    return unreachable(`A closure of a ${node.kind} is made.`);
  }
  const reference = context.tables.types.reference(type);
  const span = nestedSpanOf(context.checker.program, context.module, node);
  return closureOf(context, { entry: context.nestedIndex(node), captures }, reference, span);
}

/** A struct of `type` made of `registers`, each the field `fields` names (§5.2). */
function structMade(
  writer: FlowWriter,
  type: Type,
  {
    fields,
    rest,
    parts,
  }: {
    readonly fields: readonly (string | undefined)[];
    readonly rest?: number | undefined;
    readonly parts: readonly ValueId[];
  },
  span: AnchoredSpan,
): Register {
  // A pass visiting no field is never written, so its part is never read; a comprehension's parts
  // a field loop run at run time stored are in its struct already.
  const struct = writer.loops.comprehendedInto(parts);
  const named = new Map(
    namedParts(fields, parts).flatMap(([name, part]) =>
      struct !== undefined && writer.loops.comprehendedInto([part])
        ? []
        : [[name, writer.registerOf(part)] as const],
    ),
  );
  if (type.kind !== 'nominal' && type.kind !== 'anonymous') {
    return unreachable(`A struct of a ${type.kind} type is made.`);
  }
  const restPart = rest === undefined ? undefined : parts[rest];
  if (restPart !== undefined) {
    // The fields no other part names, known now the type is, come from the leading spread (§5.2).
    const others = (writer.context.tables.declared.fieldsOf(type) ?? []).filter(
      (field) => !named.has(field.name),
    );
    const value = writer.registerOf(restPart);
    const from = writer.typeOf(restPart);
    const read = fieldsRead(writer.context, { value, from, fields: others }, span);
    for (const [name, field] of read) {
      named.set(name, field);
    }
  }
  if (struct === undefined) {
    return structValue(writer.context, type, named, span);
  }
  storeFields(writer.context, { struct, type, named }, span);
  return struct;
}

function copied(writer: FlowWriter, operation: OperationOf<'copy'>): void {
  const { into, from, fit, site } = operation;
  const source = writer.valueOf(from);
  const { span } = site;
  if (source.kind === 'global') {
    writer.define(into, globalRead(writer, source, span), span, operation);
  } else if (
    fit === undefined &&
    source.kind === 'variable' &&
    writer.valueOf(into).kind === 'temporary'
  ) {
    const register = writer.registerOf(from);
    const rootKind = rootKindOf(writer, from);
    if (rootKind === 'register' && writer.holds(into)) {
      writer.define(into, register, span, operation);
    } else if (rootKind === 'register') {
      writer.alias(into, register);
    } else {
      const read = loadBehind(
        writer.context,
        { kind: rootKind, register },
        writer.typeOf(from),
        span,
      );
      writer.define(into, read, span, operation);
    }
  } else if (isKeyedFit(fit)) {
    writer.keyed.set(into, { from, numeric: fit.numeric });
  } else if (fit === undefined) {
    writer.define(into, writer.registerOf(from), span, operation);
  } else {
    const converted = writer.context.fitted(
      writer.registerOf(from),
      writer.typeOf(from),
      fit,
      site,
    );
    writer.define(into, converted, span, operation);
  }
}

/**
 * Compare in one representation. Fits on written expressions already ran in the flow. A fit on
 * an implicit pattern part or determined only by instantiation uses its register here (§10.2).
 */
function compareOperands(
  writer: FlowWriter,
  operands: readonly ValueId[],
  site: NodeOf<string>,
  isNegated: boolean,
): Register {
  const [left, right] = operands.map((operand) => ({
    register: writer.registerOf(operand),
    type: writer.typeOf(operand),
  }));
  if (left === undefined || right === undefined) {
    return unreachable('`==` compares two values.');
  }
  const { context } = writer;
  const match = equalityFit(context.checker, left, right);
  if (match === undefined) {
    return equal(context, site.span, [left.register, right.register], isNegated);
  }
  const source = match.side === 'right' ? right : left;
  const fitted = context.fitted(source.register, source.type, match.fit, site);
  const pair: [Register, Register] =
    match.side === 'right' ? [left.register, fitted] : [fitted, right.register];
  const result = equal(context, site.span, pair, isNegated);
  if (fitted !== source.register) {
    context.code.letGo([fitted], site.span);
  }
  return result;
}
