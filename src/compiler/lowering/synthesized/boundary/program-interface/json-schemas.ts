/**
 * The JSON Schema of what a type's codecs write, or of what they read (§17.4), for a program's
 * interface (`ista build --interface`): the third reader of a type's derived form, beside the
 * encoder and the decoder, so a schema and a codec never disagree on a key, a tag or what may be
 * missing. The two directions differ, so each has its own schemas: a writer writes every key and a
 * `Float`'s NaN as `null`, a reader does without a key it can default and reads an `@JsonBigInt`
 * from an integer too.
 *
 * - **Derived codecs** follow the form (checker rules/boundary/json-forms.ts): a struct is an object
 *   of its fields by their JSON keys, each `required` as written, only those a reader can't do
 *   without as read; an enum one
 *   object per variant, tagged by `_type`; a tuple an array of exactly its length; a literal, or a
 *   union of them, its values; a difference its left side's; a host type anything its host gives.
 *   Unknown keys are allowed, since readers ignore them. A named type's object lists its keys in
 *   the order its declaration writes its fields (program/declared-fields.ts), as `propertyOrder`:
 *   a struct lays its fields out by name (§5.2) and the interface is written with its keys sorted,
 *   so nothing else says it, and what writes a value for a person writes it as its author did. No
 *   validator reads the keyword; the name is the one other tools know it by.
 * - **Declared codecs** are the json module's and the std's (§17.4's table): primitives, an
 *   optional, an array, a map, a type crossing as its text, its reader the json module's
 *   `decodeText` (`crossesAsText`), a `Decimal` among them saying so by its `format`, since its
 *   text is its literal and a reader writes it bare, and `Json`, which is anything. Any other
 *   declared codec may write anything, so its schema is `{}`.
 * - **A named type** (a struct, an enum, a recursive alias) is written once, under its key in
 *   `types`, and referred to as `{"$ref": "#/$defs/<key>"}`: the key a host binds it by, its
 *   arguments included, so `Table<Balance>`'s `Balance` is found there. A reader gives `types` as
 *   a schema's `$defs`, where JSON Schema keeps what refers within it, so any validator resolves
 *   it. Recursion meets a type already being written, so it ends.
 *   A named type with type arguments lists the schema of each as `typeArguments`, a keyword of
 *   this dialect as `propertyOrder` is: a reader writes `Box<Leave>` from it, with no parsing of
 *   the key, and no validator reads it.
 * - A type parameter, as a generic extern's signature has, is anything. A function is written only
 *   into an exported constant, as its start key, so it is a string as written.
 */

import type { JsonValue } from '../../../../../definition/formats/interface.ts';
import { decimalFormat } from '../../../../../definition/formats/interface-shape.ts';
import type { KeyType } from '../../../../../definition/keys/extern-key.ts';
import { keyTypeText } from '../../../../../definition/keys/extern-key.ts';
import { compareOrdered } from '../../../../../foundation/language/values/order.ts';
import {
  type WellKnownDeclaration,
  wellKnown,
} from '../../../../../foundation/language/well-known/index.ts';
import { variantTagKey } from '../../../../../foundation/language/well-known/variants.ts';
import type {
  DerivedForm,
  JsonDirection,
  JsonField,
} from '../../../../checker/surface/declared/json-form.ts';
import { optionalInner } from '../../../../checker/types/identity/identity.ts';
import type { LiteralType, Type } from '../../../../checker/types/type/index.ts';
import { unfolded } from '../../../../checker/types/type/recursive-types.ts';
import { arrayElement, wellKnownArguments } from '../../../../checker/types/type/well-known.ts';
import {
  declaredFieldNames,
  inDeclaredOrder,
  variantName,
} from '../../../../program/declared-fields.ts';
import { stdModuleId } from '../../../../program/module-ids.ts';
import type { LoweringChecker } from '../../../declared-types.ts';
import { keyType } from '../../../tables/keys/extern-keys.ts';

/** A JSON Schema: a JSON value, kept apart by its name from the values it describes. */
export type JsonSchema = JsonValue;

/** The name a key spells a std declaration by. */
function keyNameOf({ role, name }: WellKnownDeclaration): string {
  return `${stdModuleId(role)}.${name}`;
}

/** The key name of `Json`, whose codecs are the identity, so its schema is anything. */
const jsonKey = keyNameOf(wellKnown.json);
const decimalKey = keyNameOf(wellKnown.decimal);
const decimalSchema: JsonSchema = { type: 'string', format: decimalFormat };

const anything: JsonSchema = {};

/** The type arguments `type` was written with: a nominal type's, as its key spells them. */
function typeArgumentsOf(type: Type): readonly Type[] {
  const own = unfolded(type);
  return own.kind === 'nominal' ? own.arguments : [];
}

/**
 * `schema`, a named type's, listing the schemas of its type arguments as `typeArguments`, where
 * it has any: its JSON may hold none of them, and its name is its declaration's alone.
 */
function withTypeArguments(schema: JsonSchema, typeArguments: readonly JsonSchema[]): JsonSchema {
  const isObject = typeof schema === 'object' && schema !== null && !Array.isArray(schema);
  return typeArguments.length > 0 && isObject ? { ...schema, typeArguments } : schema;
}

/** The schemas of one program's types in one direction, each named type written once in `types`. */
export class JsonSchemas {
  readonly #checker: LoweringChecker;
  readonly #direction: JsonDirection;
  /** Each named type written, by key: the type, whose declaration's annotations a host reads too, and its schema. */
  readonly #types = new Map<string, { readonly type: Type; readonly schema: JsonSchema }>();

  constructor(checker: LoweringChecker, direction: JsonDirection) {
    this.#checker = checker;
    this.#direction = direction;
  }

  /** Every named type a schema given so far refers to, by key. */
  get types(): Readonly<Record<string, JsonSchema>> {
    return Object.fromEntries([...this.#types].map(([key, { schema }]) => [key, schema]));
  }

  /**
   * Every named type a schema refers to, read live: one a later schema names while this is iterated
   * is reached too, as a `Map` iterates what is set while it does.
   */
  *named(): Iterable<Type> {
    for (const { type } of this.#types.values()) {
      yield type;
    }
  }

  /**
   * The schema of the JSON `type`'s codecs write, or read, as the direction is. Every named type its type arguments
   * name is written in `types` too, though its JSON may hold none of them (a table's handle names
   * its rows' type), since a host reads it there.
   */
  schemaOf(type: Type): JsonSchema {
    const key = keyType(this.#checker, type);
    const typeArguments = typeArgumentsOf(type).map((argument) => this.schemaOf(argument));
    return this.#declared(type, key) ?? this.#derived(type, key, typeArguments) ?? anything;
  }

  /** The schema of a type whose codecs the json module or the std declares; undefined otherwise. */
  #declared(type: Type, key: KeyType): JsonSchema | undefined {
    const checker = this.#checker;
    if (key.kind === 'primitive') {
      return primitiveSchemas[this.#direction][key.name];
    }
    if (key.kind === 'parameter') {
      return anything;
    }
    if (key.kind === 'named' && key.name === jsonKey) {
      return anything;
    }
    if (key.kind === 'function') {
      return functionSchemas[this.#direction];
    }
    if (checker.json.crossesAsText(type)) {
      return key.kind === 'named' && key.name === decimalKey ? decimalSchema : { type: 'string' };
    }
    const inner = optionalInner(type);
    if (inner !== undefined) {
      return { anyOf: [this.schemaOf(inner), { type: 'null' }] };
    }
    const element = arrayElement(checker, type);
    if (element !== undefined) {
      return { type: 'array', items: this.schemaOf(element) };
    }
    const [, value] = wellKnownArguments(checker, wellKnown.map, type) ?? [];
    return value === undefined
      ? undefined
      : { type: 'object', additionalProperties: this.schemaOf(value) };
  }

  /** The schema of a type with derived codecs; undefined for one with none. */
  #derived(type: Type, key: KeyType, typeArguments: readonly JsonSchema[]): JsonSchema | undefined {
    const form = this.#checker.json.derivedFormOf(type);
    if (form === undefined) {
      return undefined;
    }
    if (key.kind !== 'named') {
      return this.#formSchema(form, undefined);
    }
    const name = keyTypeText(key);
    if (!this.#types.has(name)) {
      // Listed before it is written, so a type holding itself refers to itself.
      this.#types.set(name, { type, schema: anything });
      const schema = this.#formSchema(form, key.name);
      this.#types.set(name, { type, schema: withTypeArguments(schema, typeArguments) });
    }
    return { $ref: `#/$defs/${pointerToken(name)}` };
  }

  /** The schema of `form`; `declared` is the qualified name of the type declaring it, if one does. */
  #formSchema(form: DerivedForm, declared: string | undefined): JsonSchema {
    switch (form.kind) {
      case 'record':
        return this.#object(form.fields, {}, declared);
      case 'enum':
        return {
          oneOf: form.variants.map((variant) =>
            this.#object(
              variant.fields,
              { [variantTagKey]: { const: variant.name } },
              declared === undefined ? undefined : variantName(declared, variant.name),
            ),
          ),
        };
      case 'tuple': {
        const items = form.type.elements.map((element) => this.schemaOf(element));
        return {
          type: 'array',
          prefixItems: items,
          minItems: items.length,
          maxItems: items.length,
        };
      }
      case 'literals':
        return {
          enum: form.groups.flatMap(({ literals }) => literals.map(literalJson)),
        };
      case 'difference':
        return this.schemaOf(form.type.of);
      case 'host':
        return anything;
      default:
        return form satisfies never;
    }
  }

  /**
   * An object of `fields` by their keys, beside the `fixed` ones (an enum's tag), all required;
   * `declared` names the struct or the variant whose declaration wrote them, if one did.
   */
  #object(
    fields: readonly JsonField[],
    fixed: Record<string, JsonSchema>,
    declared: string | undefined,
  ): JsonSchema {
    const crossing = fields.filter((field) => field.kind === 'key');
    const properties: Record<string, JsonSchema> = { ...fixed };
    for (const field of crossing) {
      properties[field.key] =
        field.codec?.kind === 'bigInt' ? bigIntSchemas[this.#direction] : this.schemaOf(field.type);
    }
    const needed =
      this.#direction === 'write'
        ? crossing
        : crossing.filter((field) => field.missing.kind === 'required');
    const required = [...Object.keys(fixed), ...needed.map(({ key }) => key)].sort(compareOrdered);
    const written =
      declared === undefined ? undefined : declaredFieldNames(this.#checker.program).get(declared);
    const propertyOrder = inDeclaredOrder(crossing, ({ name }) => name, written).map(
      ({ key }) => key,
    );
    return {
      type: 'object',
      properties,
      ...(written === undefined ? {} : { propertyOrder }),
      required,
    };
  }
}

/**
 * A function, which no codec reads, written only into an exported constant, as its start key
 * (constant-export.ts).
 */
const functionSchemas: Readonly<Record<JsonDirection, JsonSchema>> = {
  write: { type: 'string' },
  read: anything,
};

/** An `Int` written as the string of its digits (`@JsonBigInt`, §17.4), read from that or an integer. */
const digits: JsonSchema = { type: 'string', pattern: '^-?[0-9]+$' };
const bigIntSchemas: Readonly<Record<JsonDirection, JsonSchema>> = {
  write: digits,
  read: { anyOf: [{ type: 'integer' }, digits] },
};

/** The primitives' schemas (§17.4), alike both ways but a `Float`, written NaN and the infinities as `null`. */
function primitives(float: JsonSchema): Readonly<Record<string, JsonSchema>> {
  // biome-ignore-start lint/style/useNamingConvention: the keys are language type names.
  return {
    Int: { type: 'integer' },
    Float: float,
    Bool: { type: 'boolean' },
    String: { type: 'string' },
    Unit: { type: 'null' },
    None: { type: 'null' },
    Never: { not: {} },
  };
  // biome-ignore-end lint/style/useNamingConvention: the keys are language type names.
}

const primitiveSchemas: Readonly<Record<JsonDirection, Readonly<Record<string, JsonSchema>>>> = {
  write: primitives({ type: ['number', 'null'] }),
  read: primitives({ type: 'number' }),
};

/** A literal type's one value, as its JSON. */
function literalJson({ value }: LiteralType): JsonSchema {
  return typeof value === 'bigint' ? Number(value) : value;
}

/** `name` as one token of a JSON pointer (RFC 6901). */
export function pointerToken(name: string): string {
  return name.replaceAll('~', '~0').replaceAll('/', '~1');
}
