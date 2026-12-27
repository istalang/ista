/**
 * A value with nothing to compute is one constant, so a literal of thousands of rows is one
 * `constant` and no register per item, in what a build runs itself as in what ships.
 *
 * - **Held unwritten.** A constant one operation gives and at most one reads is kept as its form
 *   (writer.ts `heldConstant`) and written where its register is first asked for. A value made of
 *   such constants alone, or one converted as a constant converts, is a constant held the same
 *   way; whatever else reads one asks for its register, which writes it there.
 * - **With its type.** A conversion's value is of the type it converts into, which its flow value
 *   need not record, so a held constant carries the type its register is of.
 * - **Its reader's own, where code built it.** The pool's value is every instance's, pinned, where
 *   a value code made is its own to change in place: what a literal or a constructor made is read
 *   `fresh`, a copy of the pool's built in one walk at the fuel its instructions spent; a constant
 *   that was one before (a number, a `none` an optional holds) is the pool's own, as it was.
 * - **On the flow, where a value has no register yet.** Folding what the code writer is handed
 *   (`tuple`, `struct`, `variant` over registers) would decide nothing twice, but each part has a
 *   register by then, which a table of thousands declares for nothing, and the writer's accounts
 *   of what is taken, dropped and kept across a park would each learn of a register never
 *   written; the optimizer runs per entry with no pool, and not on what a build runs itself.
 * - **Not folded:** what allocates (a struct behind a handle), a spread, a comprehension, a
 *   constructor leaving a default to its entry, a value an `any` type holds, whose variant grows,
 *   and a conversion that runs code.
 */

import type { Register } from '../../../definition/operands.ts';
import { isKeyedFit } from '../../checker/surface/body/checked-fit.ts';
import {
  type ConstantForm,
  formSemantics,
} from '../../checker/surface/declared/constants/constant-form.ts';
import {
  numericForm,
  numericType,
  unitForm,
} from '../../checker/surface/declared/constants/literal-forms.ts';
import type { Operation, OperationOf, ValueId } from '../../checker/surface/flow/flow-ir.ts';
import { usesOf, writeCountOf } from '../../checker/surface/flow/uses.ts';
import { laidOut } from '../../checker/types/type/fields/field-order.ts';
import type { Type } from '../../checker/types/type/index.ts';
import { noneType } from '../../checker/types/type/primitives.ts';
import { unfolded } from '../../checker/types/type/recursive-types.ts';
import { constructedVariant } from '../../syntax/declarations/field-defaults.ts';
import { defaultFloat, signedNumberOf } from '../../syntax/expressions/literals/numbers.ts';
import type { Unary } from '../../syntax/expressions/operators/nodes.ts';
import type { AnchoredSpan } from '../../syntax/tree/positions.ts';
import type { CodeContext } from '../context.ts';
import { constantValue } from '../tables/constants.ts';
import { holdingOf } from '../values/members/holdings.ts';
import { isNoneOf } from '../values/optionals.ts';
import { constructedOf } from '../values/variant-values.ts';
import { entriesOf, namedParts } from './operations.ts';
import type { FlowWriter } from './writer.ts';

/** A constant no register holds yet: its form, the type its register is of, and whether code built it (the banner). */
export interface HeldConstant {
  readonly form: ConstantForm;
  readonly type: Type;
  readonly built: boolean;
}

/** `constant` in a fresh register owning it (the banner). */
function writtenConstant(
  context: CodeContext,
  { form, type, built }: HeldConstant,
  span: AnchoredSpan,
): Register {
  const { code, tables } = context;
  const value = tables.constant(constantValue(context, form));
  return code.constant(value, tables.types.reference(type), span, built);
}

/** The constants a flow's writer holds unwritten, by their value (the banner). */
export class HeldConstants {
  readonly #held = new Map<ValueId, HeldConstant & { readonly span: AnchoredSpan }>();

  /** The constant `value` is held as; none once written, or for any other value. */
  of(value: ValueId): HeldConstant | undefined {
    return this.#held.get(value);
  }

  /** Holds `value` as `constant`, to be written at `span`. */
  hold(value: ValueId, constant: HeldConstant, span: AnchoredSpan): void {
    this.#held.set(value, { ...constant, span });
  }

  /** Writes the constant `value` is held as, held no more: `writer` is asked for its register. */
  write(writer: FlowWriter, value: ValueId): void {
    const held = this.#held.get(value);
    if (held !== undefined) {
      this.#held.delete(value);
      writer.define(value, writtenConstant(writer.context, held, held.span), held.span);
    }
  }
}

/**
 * Whether `operation` gave its value as a constant held unwritten (the banner): only a temporary
 * one operation gives and at most one reads, which is written where that one reads it, if it asks.
 */
export function heldAsConstant(writer: FlowWriter, operation: Operation): boolean {
  const constant = constantGiven(writer, operation);
  if (constant === undefined) {
    return false;
  }
  writer.constants.hold(constant.into, constant, operation.site.span);
  return true;
}

function constantGiven(
  writer: FlowWriter,
  operation: Operation,
): (HeldConstant & { readonly into: ValueId }) | undefined {
  const { op } = operation;
  if (op !== 'compute' && op !== 'make' && op !== 'copy' && op !== 'call') {
    return undefined;
  }
  const { flow } = writer;
  const { into } = operation;
  const once =
    writer.valueOf(into).kind === 'temporary' &&
    writeCountOf(flow, into) === 1 &&
    (usesOf(flow).reads.get(into)?.length ?? 0) <= 1;
  const given = once ? givenBy[op](writer, operation as never) : undefined;
  return given === undefined ? undefined : { ...given, into };
}

/** The constant each kind of operation that may give one gives; none where it computes. */
const givenBy: {
  readonly [Op in 'compute' | 'make' | 'copy' | 'call']: (
    writer: FlowWriter,
    operation: OperationOf<Op>,
  ) => HeldConstant | undefined;
} = {
  compute: (writer, { computation, into }) => {
    const type = writer.typeOf(into);
    if (computation.kind !== 'constant') {
      return;
    }
    const constant = { form: computation.form, type, built: false };
    return isNoneOf(writer.context, computation.form, type)
      ? heldIn(writer.context, type, { ...constant, type: noneType })
      : constant;
  },
  make: constantMade,
  copy: constantCopied,
  call: (writer, operation) =>
    signedNumber(writer, operation) ?? constantConstructed(writer, operation),
};

/** `constant` as a value of `holder`; none where only code puts it there (values/members/). */
function heldIn(
  context: CodeContext,
  holder: Type,
  { form, type, built }: HeldConstant,
): HeldConstant | undefined {
  const member = unfolded(type);
  const holding = member.kind === 'union' ? undefined : holdingOf(context, holder, member);
  switch (holding?.kind) {
    case 'itself':
      return { form, type: holder, built };
    case 'variant': {
      const { union, variant } = holding;
      const held = { kind: 'member', holder: union, member: variant, value: form } as const;
      return { form: held, type: union, built };
    }
    default:
      return undefined;
  }
}

/** The forms of the constants `values` are held as; none where one of them is not. */
function formsOf(writer: FlowWriter, values: readonly ValueId[]): ConstantForm[] | undefined {
  const forms = values.flatMap((value) => writer.constants.of(value)?.form ?? []);
  return forms.length === values.length ? forms : undefined;
}

/** The value `operation` makes of constants alone: a tuple, an array, a `Map`, a struct, a variant. */
function constantMade(
  writer: FlowWriter,
  { into, made, parts }: OperationOf<'make'>,
): HeldConstant | undefined {
  const forms = formsOf(writer, parts);
  const type = writer.typeOf(into);
  const form = forms === undefined ? undefined : formMade(writer, { made, parts, type }, forms);
  // `()` is the one value of `Unit`, a constant before any fold.
  return form === undefined ? undefined : { form, type, built: form !== unitForm };
}

function formMade(
  writer: FlowWriter,
  { made, parts, type }: Pick<OperationOf<'make'>, 'made' | 'parts'> & { readonly type: Type },
  forms: readonly ConstantForm[],
): ConstantForm | undefined {
  const { declared } = writer.context.tables;
  switch (made.kind) {
    case 'tuple':
      return forms.length === 0 ? unitForm : { kind: 'tuple', elements: forms };
    case 'array':
      return made.spreads.length === 0 ? { kind: 'array', elements: forms } : undefined;
    case 'map': {
      const entries = entriesOf(forms, made.spreads).flatMap((entry) =>
        entry.kind === 'entry' ? [[entry.key, entry.value] as const] : [],
      );
      return made.spreads.length === 0 ? formSemantics.mapOf(entries) : undefined;
    }
    case 'struct':
      return structForm(writer, { made, parts, type }, forms);
    case 'variant': {
      const name =
        made.type.kind === 'nominal'
          ? declared.variantsOf(made.type)?.[made.variant]?.name
          : undefined;
      return made.type.kind === 'nominal' && name !== undefined
        ? { kind: 'variant', type: made.type, name, fields: [...forms] }
        : undefined;
    }
    default:
      return undefined;
  }
}

/** A struct of `forms`, each the field its part names, laid out as its type's (§5.2). */
function structForm(
  writer: FlowWriter,
  {
    made,
    parts,
    type,
  }: {
    readonly made: Extract<OperationOf<'make'>['made'], { readonly kind: 'struct' | 'handle' }>;
    readonly parts: readonly ValueId[];
    readonly type: Type;
  },
  forms: readonly ConstantForm[],
): ConstantForm | undefined {
  const { declared } = writer.context.tables;
  const named = new Map(namedParts(made.fields, forms));
  return made.kind === 'struct' &&
    (type.kind === 'nominal' || type.kind === 'anonymous') &&
    made.rest === undefined &&
    named.size === parts.length &&
    declared.sharedValueOf(type) === undefined &&
    writer.loops.comprehendedInto(parts) === undefined
    ? { kind: 'struct', type, fields: laidOut(declared.fieldsOf(type) ?? [], named) }
    : undefined;
}

/** The constant a copy of one gives: itself, a literal as the number it is taken as, a union's member. */
function constantCopied(
  writer: FlowWriter,
  { from, fit }: OperationOf<'copy'>,
): HeldConstant | undefined {
  const held = writer.constants.of(from);
  if (held === undefined || fit === undefined || isKeyedFit(fit)) {
    return fit === undefined ? held : undefined;
  }
  const { conversion, into } = fit;
  const numeric = conversion.kind === 'numeric' ? conversion.value : undefined;
  if (numeric === undefined && conversion.kind !== 'none') {
    return undefined;
  }
  const converted =
    numeric === undefined
      ? held
      : { form: numericForm(numeric), type: numericType(numeric), built: false };
  return into === undefined
    ? converted
    : heldIn(writer.context, into.union, { ...converted, type: into.member ?? converted.type });
}

/** The number a literal written with its sign is (§4.3), where `call` negates one a constant holds. */
function signedNumber(
  writer: FlowWriter,
  { into, arguments: given, site }: OperationOf<'call'>,
): HeldConstant | undefined {
  const [operand] = given;
  const number = site.kind === 'Unary' ? signedNumberOf(site as Unary) : undefined;
  if (number === undefined || operand?.kind !== 'value' || !writer.constants.of(operand.value)) {
    return undefined;
  }
  const value = number.kind === 'integer' ? number.value : defaultFloat(number.spelling);
  return { form: { kind: 'primitive', value }, type: writer.typeOf(into), built: false };
}

/** The variant a call of its constructor gives, every field a constant the call passes (§5.3). */
function constantConstructed(
  writer: FlowWriter,
  { call, arguments: given }: OperationOf<'call'>,
): HeldConstant | undefined {
  const values = given.flatMap((argument) => (argument.kind === 'value' ? [argument.value] : []));
  const forms = values.length === given.length ? formsOf(writer, values) : undefined;
  if (forms === undefined || constructedVariant(call.function) === undefined) {
    return undefined;
  }
  const closed = writer.context.closed(call);
  const fields = closed.binding.flatMap((source) =>
    source.kind === 'argument' ? [forms[source.index] as ConstantForm] : [],
  );
  if (closed.kind !== 'function' || fields.length < closed.binding.length) {
    return undefined;
  }
  const form = {
    kind: 'variant',
    ...constructedOf(writer.context.tables.declared, { instance: closed.instance, fields }),
  } as const;
  return { form, type: form.type, built: true };
}
