/**
 * A collection with nothing to compute is one value of the flow: an array or a `Map` made of
 * constants alone is one constant, and so is one converted as a constant converts, so a table of
 * thousands of rows is one value to every rule of a body and to lowering, with no temporary of its
 * parts.
 *
 * - **A struct, a tuple or a variant is one only as an item of a collection,** made of constants,
 *   by its constructor or converted, folded where the collection takes it (../expressions/literals.ts)
 *   whatever the other items are: standing on its own it is made of its parts, which the rules
 *   tell apart (`two.a` is none of `two.b`), where a collection's items were never told apart.
 *   A value of no parts has none to tell.
 * - **Decided where it is built** (flow-builder.ts `folded`): the parts must be the last
 *   things built, so nothing read them and taking them back leaves the flow as if the literal had
 *   been written as one constant. Nothing is held unwritten and no later reader is guessed at.
 *   - Rejected: an expression giving "a value or a constant" before anything is emitted, so that
 *     nothing is taken back. Every builder of ../expressions/ would return either and every reader
 *     of one would emit it first; or a reading of the syntax before it is built would say again
 *     what the builders say (a constructor's call, a conversion's fit), the second reader P21
 *     deleted. Taking back touches three states, each named where it is gained (`temporary`).
 * - **Made, or computed.** What a literal or a constructor made is its reader's own, to change in
 *   place: a `make` of a constant, which lowering reads as a copy of the pool's. A constant that
 *   was one before (a number, a `none` an optional holds, `()`) is a `compute`, the pool's own.
 * - **What holds it** is `directHolding`, for the open types of a generic body and an
 *   instantiation's alike: a union's member is its variant. Lowering lays the form's types out.
 * - **Not folded:** what allocates (a struct behind a handle), a spread, a comprehension, whose
 *   passes are blocks of their own, a constructor leaving a default to its entry, a value an `any`
 *   type holds, whose variant grows, and a conversion that runs code.
 */

import type { NodeOf } from '../../../../../syntax/tree/node.ts';
import type { FlowChecker } from '../../../../surface/body/checked-body.ts';
import { isKeyedFit, type WrittenFit } from '../../../../surface/body/checked-fit.ts';
import type { ResolvedCall } from '../../../../surface/calls/resolved-call.ts';
import {
  type ConstantForm,
  formSemantics,
} from '../../../../surface/declared/constants/constant-form.ts';
import {
  isNoneOf,
  numericForm,
  numericType,
  unitForm,
} from '../../../../surface/declared/constants/literal-forms.ts';
import { variantConstructed } from '../../../../surface/fields/named-variants.ts';
import { entriesOf, namedParts } from '../../../../surface/flow/flow-graph.ts';
import type { FlowValue, Made, Operation, ValueId } from '../../../../surface/flow/flow-ir.ts';
import type { Conversion } from '../../../../types/fitting/fit/conversions/conversion.ts';
import { directHolding } from '../../../../types/identity/holdings.ts';
import { laidOut } from '../../../../types/type/fields/field-order.ts';
import type { Type } from '../../../../types/type/index.ts';
import { baseOf } from '../../../../types/type/literals.ts';
import { noneType } from '../../../../types/type/primitives.ts';
import { unfolded } from '../../../../types/type/recursive-types.ts';

/**
 * A constant a flow gives: its form, the type its value is of, which a conversion's temporary need
 * not record (conversions.ts), and whether code made it, its reader's own (the banner). `made`
 * is no reading of the form: a duration literal is a struct the pool owns, computed, and one
 * derived from "has parts" would be copied and paid for each time it runs.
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
  return type !== undefined && isNoneOf(checker.typeRules, constant.form, type)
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

/** The constant the value `what` makes of constants is, standing on its own (the banner). */
export function constantAlone(
  checker: FlowChecker,
  what: Made,
  type: Type | undefined,
  parts: readonly Constant[],
): Constant | undefined {
  return what.kind === 'array' || what.kind === 'map' || parts.length === 0
    ? constantMade(checker, what, type, parts)
    : undefined;
}

/** The value of `type` `what` makes of constants alone: a tuple, an array, a `Map`, a struct, a variant. */
function constantMade(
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

/** What the last operations of a block give, read back (`trailingConstants`). */
export interface Trailing {
  /** Undefined unless those operations give exactly the parts asked for, the last values, as asked. */
  readonly constants: readonly Constant[] | undefined;
  /** The temporaries those operations gave, the parts and what the parts are made of. */
  readonly taken: readonly ValueId[];
}

/** The constant an operation gives a temporary of a type, read one way or another. */
type Giving = (operation: Operation, type: Type | undefined) => Constant | undefined;

/**
 * The constants the last `operations` built give `parts`, the last part last and each one of the
 * last `values`, a temporary: each a constant as it stands (`constantGiven`) or, where the parts
 * are `items` of a collection, a value made of constants, which is no constant yet (the banner).
 */
export function trailingConstants(
  checker: FlowChecker,
  {
    operations,
    values,
  }: { readonly operations: readonly Operation[]; readonly values: readonly FlowValue[] },
  parts: readonly ValueId[],
  items: boolean,
): Trailing {
  const taken: ValueId[] = [];
  let at = operations.length;
  const given = (asked: readonly ValueId[], giving: Giving): readonly Constant[] | undefined => {
    const constants: Constant[] = [];
    for (const value of asked.toReversed()) {
      at -= 1;
      const operation = operations[at];
      const part = operation && 'into' in operation && operation.into === value && values[value];
      const constant =
        operation && part && part.kind === 'temporary' ? giving(operation, part.type) : undefined;
      if (constant === undefined) {
        return undefined;
      }
      taken.push(value);
      constants.push(constant);
    }
    return constants.reverse();
  };
  const asItStands: Giving = (operation, type) => constantGiven(checker, operation, type);
  const ofConstants: Giving = (operation, type) =>
    itemGiven(checker, operation, type, (asked) =>
      given(asked, (inner, of) => asItStands(inner, of) ?? ofConstants(inner, of)),
    );
  const constants = given(parts, items ? ofConstants : asItStands);
  const last = taken.every((value) => value >= values.length - taken.length);
  return { constants: last ? constants : undefined, taken };
}

/**
 * The constant `operation` gives as an item of a collection, where what it is made of, which
 * `given` reads of the operations before it, is constants: a value made, a variant its constructor
 * gives, a value converted.
 */
function itemGiven(
  checker: FlowChecker,
  operation: Operation,
  type: Type | undefined,
  given: (values: readonly ValueId[]) => readonly Constant[] | undefined,
): Constant | undefined {
  if (operation.op === 'make') {
    const parts = given(operation.parts);
    return parts && constantMade(checker, operation.made, type, parts);
  }
  if (operation.op === 'copy' && operation.fit !== undefined) {
    const [from] = given([operation.from]) ?? [];
    return from && constantCopied(from, operation.fit);
  }
  if (operation.op !== 'call' || type === undefined) {
    return undefined;
  }
  const passed = operation.arguments.flatMap((each) => (each.kind === 'value' ? [each.value] : []));
  const fields = passed.length === operation.arguments.length ? given(passed) : undefined;
  return fields && constantConstructed(checker, operation.call, type, fields);
}

/**
 * The constant a copy of `from` gives converted as `fit` says: a literal as the number it is taken
 * as, or as its base, whose value a lone literal is already (§4.3), and a union's member.
 */
export function constantCopied(from: Constant, fit: WrittenFit): Constant | undefined {
  if (isKeyedFit(fit)) {
    return undefined;
  }
  const { conversion, into } = fit;
  const converted = convertedAlone(from, conversion);
  return into === undefined || converted === undefined
    ? converted
    : heldIn(into.union, { ...converted, type: into.member ?? converted.type });
}

/** `from` as `conversion` converts the value itself, before a union takes it; none where code does. */
function convertedAlone(from: Constant, conversion: Conversion): Constant | undefined {
  if (conversion.kind === 'numeric') {
    const { value } = conversion;
    return { form: numericForm(value), type: numericType(value), made: false };
  }
  if (conversion.kind === 'base') {
    // Only a union of literals changes: its value says which, where a lone one is the value.
    const lone =
      from.form.kind === 'primitive' && from.type && unfolded(from.type).kind !== 'union';
    return lone ? { ...from, type: from.type && baseOf(from.type) } : undefined;
  }
  return conversion.kind === 'none' ? from : undefined;
}

/** The variant of `type` a call of its constructor gives, every field a constant the call passes (§5.3). */
function constantConstructed(
  checker: FlowChecker,
  call: ResolvedCall,
  type: Type,
  given: readonly Constant[],
): Constant | undefined {
  const fields = call.binding.flatMap((source) =>
    source.kind === 'argument' ? (given[source.index]?.form ?? []) : [],
  );
  const built =
    call.kind === 'function' && fields.length === call.binding.length
      ? variantConstructed(checker, type, call.function, fields)
      : undefined;
  return built && made({ kind: 'variant', ...built }, built.type);
}
