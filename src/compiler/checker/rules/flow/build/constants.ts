/**
 * A literal with nothing to compute is one value of the flow: a value made of constants alone, a
 * constant converted as a constant converts, or a variant its constructor is given constants for
 * is one constant, so a table of thousands of rows is one value to every rule of a body and to
 * lowering, with no temporary of its parts.
 *
 * - **Decided where it is built** (builder/flow-builder.ts `folded`): the parts must be the last
 *   things built, so nothing read them and taking them back leaves the flow as if the literal had
 *   been written as one constant. Nothing is held unwritten and no later reader is guessed at.
 * - **Made, or computed.** What a literal or a constructor made is its reader's own, to change in
 *   place: a `make` of a constant, which lowering reads as a copy of the pool's. A constant that
 *   was one before (a number, a `none` an optional holds, `()`) is a `compute`, the pool's own.
 * - **What holds it** is `directHolding`, for the open types of a generic body and an
 *   instantiation's alike: a union's member is its variant. Lowering lays the form's types out.
 * - **Not folded:** what allocates (a struct behind a handle), a spread, a comprehension, whose
 *   passes are blocks of their own, a constructor leaving a default to its entry, a value an `any`
 *   type holds, whose variant grows, and a conversion that runs code.
 */

import { constructedVariant } from '../../../../syntax/declarations/field-defaults.ts';
import type { NodeOf } from '../../../../syntax/tree/node.ts';
import type { FlowChecker } from '../../../surface/body/checked-body.ts';
import { isKeyedFit, type WrittenFit } from '../../../surface/body/checked-fit.ts';
import type { ResolvedCall } from '../../../surface/calls/resolved-call.ts';
import {
  type ConstantForm,
  formSemantics,
} from '../../../surface/declared/constants/constant-form.ts';
import {
  numericForm,
  numericType,
  unitForm,
} from '../../../surface/declared/constants/literal-forms.ts';
import { variantNamedIn } from '../../../surface/fields/named-variants.ts';
import type { FlowValue, Made, Operation, ValueId } from '../../../surface/flow/flow-ir.ts';
import { entriesOf, namedParts } from '../../../surface/flow/made-parts.ts';
import { mayBeNone } from '../../../types/algebra/index.ts';
import { directHolding } from '../../../types/identity/identity.ts';
import { mayHold } from '../../../types/type/answers.ts';
import { laidOut, namedValues } from '../../../types/type/fields/field-order.ts';
import type { Type } from '../../../types/type/index.ts';
import { noneType } from '../../../types/type/primitives.ts';
import { unfolded } from '../../../types/type/recursive-types.ts';

/**
 * A constant a flow gives: its form, the type its value is of, which a conversion's temporary need
 * not record (conversions.ts), and whether code made it, its reader's own (the banner).
 */
export interface Constant {
  readonly form: ConstantForm;
  readonly type: Type | undefined;
  readonly made: boolean;
}

const made = (form: ConstantForm, type: Type | undefined): Constant => ({ form, type, made: true });

/** The operation giving `into` the constant `constant` at `site`: a `make`, or a `compute` (the banner). */
export function givingConstant(
  site: NodeOf<string>,
  into: ValueId,
  { form, made: isMade }: Constant,
): Operation {
  return isMade
    ? { op: 'make', site, into, made: { kind: 'constant', form }, parts: [] }
    : { op: 'compute', site, into, computation: { kind: 'constant', form }, operands: [] };
}

/**
 * The constant `operation` gives as a part of another value, its own of `type`: what it makes or
 * computes, a `none` as what `type` holds it as; none where it computes, or only code puts it there.
 */
function constantGiven(
  checker: FlowChecker,
  operation: Operation,
  type: Type | undefined,
): Constant | undefined {
  if (operation.op === 'make') {
    return operation.made.kind === 'constant' ? made(operation.made.form, type) : undefined;
  }
  if (operation.op !== 'compute' || operation.computation.kind !== 'constant') {
    return undefined;
  }
  const constant = { form: operation.computation.form, type, made: false };
  if (constant.form.kind !== 'primitive' || constant.form.value !== null || type === undefined) {
    return constant;
  }
  return mayHold(mayBeNone(type, checker.typeRules), 'holds')
    ? heldIn(type, { ...constant, type: noneType })
    : constant;
}

/** `constant` as a value of `holder`; none where only code puts it there, or its type isn't known. */
function heldIn(holder: Type, constant: Constant): Constant | undefined {
  const member = constant.type && unfolded(constant.type);
  const holding =
    member === undefined || member.kind === 'union' ? undefined : directHolding(holder, member);
  if (holding?.kind !== 'variant') {
    return holding && { ...constant, type: holder };
  }
  const { union, variant } = holding;
  const form = { kind: 'member', holder: union, member: variant, value: constant.form } as const;
  return { ...constant, form, type: union };
}

/** The value of `type` `what` makes of constants alone: a tuple, an array, a `Map`, a struct, a variant. */
export function constantMade(
  checker: FlowChecker,
  what: Made,
  type: Type | undefined,
  parts: readonly Constant[],
): Constant | undefined {
  const forms = parts.map(({ form }) => form);
  switch (what.kind) {
    case 'tuple':
      // `()` is the one value of `Unit`, a constant before any fold.
      return forms.length === 0
        ? { form: unitForm, type, made: false }
        : made({ kind: 'tuple', elements: forms }, type);
    case 'array':
      return what.spreads.length === 0 ? made({ kind: 'array', elements: forms }, type) : undefined;
    case 'map': {
      const entries = entriesOf(forms, what.spreads).flatMap((entry) =>
        entry.kind === 'entry' ? [[entry.key, entry.value] as const] : [],
      );
      return what.spreads.length === 0 ? made(formSemantics.mapOf(entries), type) : undefined;
    }
    case 'struct':
      return structMade(checker, what, type, forms);
    case 'variant': {
      const { type: of, variant } = what;
      const name = of.kind === 'nominal' ? checker.variantsOf(of)?.[variant]?.name : undefined;
      return of.kind === 'nominal' && name !== undefined
        ? made({ kind: 'variant', type: of, name, fields: forms }, type)
        : undefined;
    }
    default:
      return undefined;
  }
}

/** A struct of `type` made of `forms`, each the field its part names, laid out as its type's (§5.2). */
function structMade(
  checker: FlowChecker,
  { fields, rest }: Extract<Made, { readonly kind: 'struct' | 'handle' }>,
  type: Type | undefined,
  forms: readonly ConstantForm[],
): Constant | undefined {
  const named = new Map(namedParts(fields, forms));
  return (type?.kind === 'nominal' || type?.kind === 'anonymous') &&
    rest === undefined &&
    named.size === forms.length &&
    checker.sharedValueOf(type) === undefined
    ? made({ kind: 'struct', type, fields: laidOut(checker.fieldsOf(type) ?? [], named) }, type)
    : undefined;
}

/**
 * The constants the last of `operations` give `parts`, each a temporary `partAt` gives: undefined
 * unless those operations give exactly the parts, every one a constant (`constantGiven`).
 */
export function trailingConstants(
  checker: FlowChecker,
  operations: readonly Operation[],
  parts: readonly ValueId[],
  partAt: (value: ValueId) => FlowValue | undefined,
): readonly Constant[] | undefined {
  const given = new Map<ValueId, Constant>();
  const last =
    parts.length > operations.length ? [] : operations.slice(operations.length - parts.length);
  for (const operation of last) {
    const part = 'into' in operation ? partAt(operation.into) : undefined;
    const constant =
      part?.kind === 'temporary' ? constantGiven(checker, operation, part.type) : undefined;
    if ('into' in operation && constant !== undefined) {
      given.set(operation.into, constant);
    }
  }
  const constants = parts.flatMap((part) => given.get(part) ?? []);
  return given.size === parts.length && constants.length === parts.length ? constants : undefined;
}

/** The constant a copy of `from` gives converted as `fit` says: a literal as the number it is taken as, a union's member. */
export function constantCopied(from: Constant, fit: WrittenFit): Constant | undefined {
  if (isKeyedFit(fit)) {
    return undefined;
  }
  const { conversion, into } = fit;
  const numeric = conversion.kind === 'numeric' ? conversion.value : undefined;
  if (numeric === undefined && conversion.kind !== 'none') {
    return undefined;
  }
  const converted =
    numeric === undefined
      ? from
      : { form: numericForm(numeric), type: numericType(numeric), made: false };
  return into === undefined
    ? converted
    : heldIn(into.union, { ...converted, type: into.member ?? converted.type });
}

/** The variant of `type` a call of its constructor gives, every field a constant the call passes (§5.3). */
export function constantConstructed(
  checker: FlowChecker,
  call: ResolvedCall,
  type: Type,
  given: readonly Constant[],
): Constant | undefined {
  const constructed = call.kind === 'function' ? constructedVariant(call.function) : undefined;
  const variant =
    constructed && variantNamedIn(checker, type, constructed.variant.name.text)?.variant;
  const fields = call.binding.flatMap((source) =>
    source.kind === 'argument' ? (given[source.index]?.form ?? []) : [],
  );
  return type.kind === 'nominal' && variant !== undefined && fields.length === call.binding.length
    ? made(
        {
          kind: 'variant',
          type,
          name: variant.name,
          fields: laidOut(variant.fields, namedValues(variant.declared, fields)),
        },
        type,
      )
    : undefined;
}
