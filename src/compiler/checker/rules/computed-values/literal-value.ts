/**
 * A value read from literal syntax with no run (§5.1): a literal, a number negated, and a tuple, an
 * array, a map or a struct literal of them, a field left out its declared default read the same
 * way, each put into a union or made the number its place takes. It is a shortcut and never a
 * second meaning: what it reads is the value a run of the same expression gives
 * (literal-value.test.ts holds the two equal), and anything else is undefined, the run's to give.
 *
 * - **Nothing only a run decides is read**: a value put into an `any` type is held as the run
 *   spells its type, a conversion part by part is lowering's (functions/fits/), a name is another
 *   value's.
 * - **A default is read in its declaration's own types**, so one naming a type parameter of its
 *   struct is left to the run, which closes it.
 */

import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import type { ArrayLiteral, MapLiteral } from '../../../syntax/expressions/collections.ts';
import type { Expression } from '../../../syntax/expressions/index.ts';
import { defaultFloat, signedNumberOf } from '../../../syntax/expressions/literals/numbers.ts';
import type { StructLiteral } from '../../../syntax/expressions/structs/index.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import type { CheckedBody, FieldSource } from '../../surface/body/checked-body.ts';
import type { FitStep } from '../../surface/body/checked-fit.ts';
import {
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

/** What reading a literal takes of the checker: layouts, and a struct's declared defaults. */
export type LiteralReader = Pick<CheckerContext, 'fieldsOf' | 'parametersOf' | 'defaultsOf'>;

/** The value `node` writes, as `body` checked it; undefined for what isn't literal data. */
export function literalValue(
  checker: LiteralReader,
  node: Expression,
  body: CheckedBody,
): ConstantForm | undefined {
  const fits = body.fitsAt(node);
  return fits === 'misfit'
    ? undefined
    : fits.reduce<ConstantForm | undefined>(fitted, written({ checker, body }, node));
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

/** What reading a part takes: the checker's layouts, and the checked body the part stands in. */
interface Reading {
  readonly checker: LiteralReader;
  readonly body: CheckedBody;
}

/** The value `node` writes before its place converts it. */
function written(reading: Reading, node: Expression): ConstantForm | undefined {
  const { checker, body } = reading;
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
      return literalValue(checker, node.expression, body);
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

/** Each of `nodes` read; undefined where any isn't literal data. */
function allOf(
  { checker, body }: Reading,
  nodes: readonly Expression[],
): readonly ConstantForm[] | undefined {
  const forms = nodes.flatMap((each) => literalValue(checker, each, body) ?? []);
  return forms.length === nodes.length ? forms : undefined;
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
  { checker, body }: Reading,
  source: FieldSource,
  at: number,
): { readonly field: string; readonly value: ConstantForm } | undefined {
  if (source.kind !== 'value' && source.kind !== 'default') {
    return undefined;
  }
  const value =
    source.kind === 'value'
      ? literalValue(checker, source.value, body)
      : defaultValue(checker, source.call.function, at);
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
      : literalValue(checker, value, checked);
  const isClosed =
    form !== undefined && typesIn(form).every((type) => openKeysIn(type).length === 0);
  return isClosed ? form : undefined;
}
