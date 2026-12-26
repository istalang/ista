/**
 * A value read from literal syntax with no run (§5.1): a literal, a number negated, a lambda
 * capturing nothing, an enum variant (literal-variants.ts), and a tuple, an array, a map or a struct
 * literal of them, a field left out its declared default read the same way, each put into a union
 * or made the number its place takes. It is a shortcut and never a
 * second meaning: what it reads is the value a run of the same expression gives
 * (literal-value.test.ts holds the two equal), and anything else is undefined, the run's to give.
 *
 * - **Nothing only a run decides is read**: a value put into an `any` type is held as the run
 *   spells its type, a conversion part by part is lowering's (functions/fits/), a name is another
 *   value's.
 * - **A default is read in its declaration's own types**, so one naming a type parameter of its
 *   struct, or holding a lambda, whose code an instance of the struct owns, is left to the run,
 *   which closes it.
 */

import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import type { Lambda } from '../../../syntax/expressions/closures/lambdas.ts';
import type { ArrayLiteral, MapLiteral } from '../../../syntax/expressions/collections.ts';
import type { Expression } from '../../../syntax/expressions/index.ts';
import { defaultFloat, signedNumberOf } from '../../../syntax/expressions/literals/numbers.ts';
import type { StructLiteral } from '../../../syntax/expressions/structs/index.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import type { CheckedBody, FieldSource } from '../../surface/body/checked-body.ts';
import type { FitStep } from '../../surface/body/checked-fit.ts';
import {
  type ConstantClosureOwner,
  type ConstantForm,
  formSemantics,
} from '../../surface/declared/constants/constant-form.ts';
import { typesIn } from '../../surface/declared/constants/form-types.ts';
import {
  literalForm,
  numericForm,
  unitForm,
} from '../../surface/declared/constants/literal-forms.ts';
import type { Fit } from '../../types/fitting/fit/index.ts';
import { openKeysIn } from '../../types/parts/type-parts.ts';
import { laidOut } from '../../types/type/fields/field-order.ts';
import {
  constructedVariantValue,
  fieldlessVariant,
  type VariantReading,
} from './literal-variants.ts';

/** What reading a literal takes of the checker: layouts, and a struct's declared defaults. */
export type LiteralReader = Pick<
  CheckerContext,
  'fieldsOf' | 'parametersOf' | 'defaultsOf' | 'moduleOf' | 'bindings' | 'variantsOf'
>;

/**
 * A value's own expression: the checked body it stands in, and what owns that body, which a
 * lambda written in it runs as code of; none for a field's default, read in its declaration's
 * types, whose lambda only a closed instance owns.
 */
export interface LiteralSource {
  /** The module the expression is written in. */
  readonly module: ModuleId;
  readonly body: CheckedBody;
  readonly owner: ConstantClosureOwner | undefined;
}

/** The value `node` of `source` writes; undefined for what isn't literal data. */
export function literalValue(
  checker: LiteralReader,
  node: Expression,
  source: LiteralSource,
): ConstantForm | undefined {
  const fits = source.body.fitsAt(node);
  return fits === 'misfit'
    ? undefined
    : fits.reduce<ConstantForm | undefined>(fitted, written({ checker, ...source }, node));
}

/** `form` made to fit as `step` says; undefined for a conversion only a run makes (the banner). */
function fitted(form: ConstantForm | undefined, { fit }: FitStep): ConstantForm | undefined {
  const converted = form && convertedBy(form, fit.conversion);
  const { into } = fit;
  if (into === undefined || converted === undefined) {
    return converted;
  }
  const { union, member } = into;
  return union.kind === 'union' && member !== undefined
    ? { kind: 'member', holder: union, member, value: converted }
    : undefined;
}

/** `form` as `conversion` makes it, where the reader makes it as a run does. */
function convertedBy(form: ConstantForm, conversion: Fit['conversion']): ConstantForm | undefined {
  switch (conversion.kind) {
    case 'none':
      return form;
    case 'numeric':
      return numericForm(conversion.value);
    case 'base':
      // A union of literals' value is its member's literal, which is its base's value already.
      return form.kind === 'member' ? form.value : form;
    default:
      return undefined;
  }
}

/** What reading a part takes: the checker's layouts, and the value the part stands in. */
interface Reading extends LiteralSource {
  readonly checker: LiteralReader;
}

/** The value `node` writes before its place converts it. */
function written(reading: Reading, node: Expression): ConstantForm | undefined {
  const { body } = reading;
  switch (node.kind) {
    case 'IntegerLiteral':
    case 'FloatLiteral':
    case 'StringLiteral':
    case 'BooleanLiteral':
    case 'NoneLiteral':
    case 'DurationLiteral':
      return literalForm(node, body.typeOf(node));
    case 'Unary':
      return negatedNumber(node);
    case 'Parenthesized':
      return part(reading, node.expression);
    case 'Lambda':
      return lambdaValue(reading, node);
    case 'Identifier':
    case 'MemberAccess':
    case 'TypeApplication':
      return fieldlessVariant(variantReading(reading), node);
    case 'Call':
      return constructedVariantValue(variantReading(reading), node);
    case 'Tuple': {
      const elements = allOf(reading, node.elements);
      return elements && (elements.length === 0 ? unitForm : { kind: 'tuple', elements });
    }
    case 'ArrayLiteral':
      return arrayValue(reading, node);
    case 'MapLiteral':
      return mapValue(reading, node);
    case 'StructLiteral':
      return structValue(reading, node);
    default:
      return undefined;
  }
}

/** A part of the value `reading` reads, read as the value itself is. */
function part({ checker, ...source }: Reading, node: Expression): ConstantForm | undefined {
  return literalValue(checker, node, source);
}

/** `reading` as a variant's reader takes it (literal-variants.ts). */
function variantReading(reading: Reading): VariantReading {
  return {
    ...reading,
    part: (node) => part(reading, node),
    defaultAt: (declaration, at) => defaultValue(reading.checker, declaration, at),
  };
}

/** Each of `nodes` read; undefined where any isn't literal data. */
function allOf(
  reading: Reading,
  nodes: readonly Expression[],
): readonly ConstantForm[] | undefined {
  const forms = nodes.flatMap((each) => part(reading, each) ?? []);
  return forms.length === nodes.length ? forms : undefined;
}

/**
 * A lambda capturing nothing: a function value of its own code (§6.4), which a run reads back as
 * the same (lowering/synthesized/side-programs/result-forms.ts).
 */
function lambdaValue({ body, owner }: Reading, lambda: Lambda): ConstantForm | undefined {
  const captures = body.functionOf(lambda)?.captures.length;
  return owner !== undefined && captures === 0
    ? { kind: 'function', code: { kind: 'lambda', lambda, owner } }
    : undefined;
}

/** A number literal negated, as written. */
function negatedNumber(node: Expression): ConstantForm | undefined {
  const number = signedNumberOf(node);
  return (
    number && {
      kind: 'primitive',
      value: number.kind === 'fraction' ? defaultFloat(number.spelling) : number.value,
    }
  );
}

/** An array of its elements, none spread. */
function arrayValue(reading: Reading, node: ArrayLiteral): ConstantForm | undefined {
  const items = node.elements.flatMap((each) => (each.kind === 'Spread' ? [] : [each]));
  const isArray = reading.body.collectionFormOf(node) === 'array';
  const elements =
    isArray && items.length === node.elements.length ? allOf(reading, items) : undefined;
  return elements && { kind: 'array', elements };
}

/** A map of its entries in order, none spread, a later equal key replacing the value (§3.3). */
function mapValue(reading: Reading, node: MapLiteral): ConstantForm | undefined {
  if (reading.body.collectionFormOf(node) !== 'map') {
    return undefined;
  }
  const pairs: (readonly [ConstantForm, ConstantForm])[] = [];
  for (const entry of node.entries) {
    const [key, value] =
      (entry.kind === 'MapEntry' && allOf(reading, [entry.key, entry.value])) || [];
    if (key === undefined || value === undefined) {
      return undefined;
    }
    pairs.push([key, value]);
  }
  return formSemantics.mapOf(pairs);
}

/** A struct literal's value: each field as written, or its declared default, laid out. */
function structValue(reading: Reading, node: StructLiteral): ConstantForm | undefined {
  const { checker, body } = reading;
  const type = body.typeOf(node);
  const fields = type?.kind === 'nominal' ? checker.fieldsOf(type) : undefined;
  const sources = body.sourcesOf(node);
  if (type?.kind !== 'nominal' || fields === undefined || sources === undefined) {
    return undefined;
  }
  const forms = new Map<string, ConstantForm>();
  for (const source of sources) {
    const form = fieldValue(reading, source, forms.size);
    if (form === undefined) {
      return undefined;
    }
    forms.set(form.field, form.value);
  }
  return { kind: 'struct', type, fields: laidOut(fields, forms) };
}

/** What `source` gives its field, the one `at` in declaration order: written, or its default. */
function fieldValue(
  reading: Reading,
  source: FieldSource,
  at: number,
): { readonly field: string; readonly value: ConstantForm } | undefined {
  if (source.kind !== 'value' && source.kind !== 'default') {
    return undefined;
  }
  const value =
    source.kind === 'value'
      ? part(reading, source.value)
      : defaultValue(reading.checker, source.call.function, at);
  return value && { field: source.field, value };
}

/**
 * The declared default of the field `at` of the struct whose fields `declaration` takes, where it
 * is literal data naming no type parameter of its struct (the banner).
 */
function defaultValue(
  checker: LiteralReader,
  declaration: FunctionDeclaration,
  at: number,
): ConstantForm | undefined {
  const parameter =
    checker.parametersOf(declaration)[at] ?? unreachable('A default is a declared field’s.');
  const value = parameter.node.defaultValue;
  const checked = checker.defaultsOf(declaration);
  const form =
    value === undefined || checked === undefined
      ? undefined
      : literalValue(checker, value, {
          module: checker.moduleOf(declaration),
          body: checked,
          owner: undefined,
        });
  const isClosed =
    form !== undefined && typesIn(form).every((type) => openKeysIn(type).length === 0);
  return isClosed ? form : undefined;
}
