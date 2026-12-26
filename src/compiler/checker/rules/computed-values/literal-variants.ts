/**
 * An enum variant read from literal syntax with no run (§5.1, §5.3; literal-value.ts): a variant
 * with no fields, named bare or qualified, and a variant's constructor called with literal
 * arguments, each field its argument or its declared default, as checking bound the call
 * (`FunctionCall.binding`), so nothing here decides which argument a field takes. A rest
 * parameter's items, a spread argument and a receiver are left to the run.
 */

import { constructedVariant } from '../../../syntax/declarations/field-defaults.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import type { MemberAccess } from '../../../syntax/expressions/access/index.ts';
import { argumentValue } from '../../../syntax/expressions/calls/arguments.ts';
import type {
  Call,
  CallArgument,
  TypeApplication,
} from '../../../syntax/expressions/calls/index.ts';
import { writtenArgumentsOf } from '../../../syntax/expressions/calls/readings.ts';
import type { Expression } from '../../../syntax/expressions/index.ts';
import type { Identifier } from '../../../syntax/tree/node.ts';
import type { Checker } from '../../check.ts';
import type { CheckedBody } from '../../surface/body/checked-body.ts';
import type { NameScope } from '../../surface/body/chosen-names.ts';
import type { FunctionCall } from '../../surface/calls/resolved-call.ts';
import type { ConstantForm } from '../../surface/declared/constants/constant-form.ts';
import { variantNamedIn, variantOfName } from '../../surface/fields/named-variants.ts';
import { laidOut, namedValues } from '../../types/type/fields/field-order.ts';

/** What reading a variant takes: where its name is read, and how its parts and defaults are. */
export interface VariantReading extends NameScope {
  readonly checker: NameScope['checker'] & Pick<Checker, 'variantsOf'>;
  readonly body: CheckedBody;
  /** A part of the value, read as the value itself is. */
  readonly part: (node: Expression) => ConstantForm | undefined;
  /** The declared default of the field `at` of the variant `declaration` builds. */
  readonly defaultAt: (declaration: FunctionDeclaration, at: number) => ConstantForm | undefined;
}

/** A name that may be a variant with no fields. */
export type VariantName = Identifier | MemberAccess | TypeApplication;

/** The variant with no fields `node` names; undefined for any other name. */
export function fieldlessVariant(reading: VariantReading, node: VariantName | Call) {
  const named = variantOfName(reading, node);
  return named?.variant.fields.length === 0
    ? variantOf(reading, node, named.variant.name.text, [])
    : undefined;
}

/** The variant `node` constructs from literal arguments; undefined for any other call. */
export function constructedVariantValue(
  reading: VariantReading,
  node: Call,
): ConstantForm | undefined {
  const call = reading.body.resolved.get(node);
  const constructed = call?.kind === 'function' ? constructedVariant(call.function) : undefined;
  if (call?.kind !== 'function' || constructed === undefined) {
    return fieldlessVariant(reading, node);
  }
  const fields = call.receiver === undefined ? boundFields(reading, node, call) : undefined;
  return fields && variantOf(reading, node, constructed.variant.name.text, fields);
}

/** The value each field of the variant `call` builds takes, in declaration order (the banner). */
function boundFields(
  reading: VariantReading,
  node: Call,
  call: FunctionCall,
): readonly ConstantForm[] | undefined {
  const written = writtenArgumentsOf(node);
  const fields: ConstantForm[] = [];
  for (const source of call.binding) {
    const field =
      source.kind === 'default'
        ? reading.defaultAt(call.function, fields.length)
        : source.kind === 'argument' && argumentRead(reading, written[source.index]);
    if (field === undefined || field === false) {
      return undefined;
    }
    fields.push(field);
  }
  return fields;
}

/** `argument` read, where it is one value and no spread of several. */
function argumentRead(
  reading: VariantReading,
  argument: CallArgument | undefined,
): ConstantForm | undefined {
  return argument === undefined || argument.kind === 'Spread'
    ? undefined
    : reading.part(argumentValue(argument));
}

/** The variant `name` of the enum `node` is typed as, its `fields` as declared, laid out. */
function variantOf(
  { checker, body }: VariantReading,
  node: Expression,
  name: string,
  fields: readonly ConstantForm[],
): ConstantForm | undefined {
  const type = body.typeOf(node);
  const variant = type && variantNamedIn(checker, type, name)?.variant;
  return type?.kind === 'nominal' && variant !== undefined
    ? {
        kind: 'variant',
        type,
        name,
        fields: laidOut(variant.fields, namedValues(variant.declared, fields)),
      }
    : undefined;
}
