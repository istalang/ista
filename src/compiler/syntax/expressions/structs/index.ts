/**
 * Struct literal nodes and what an item gives (§5.2, §5.4). The parser decides only the syntax:
 * `P{x}` names a field `x` whatever `P` declares.
 */

import type { Word } from '../../tokens/words/grammar-words.ts';
import type { Identifier, Invalid, NodeOf } from '../../tree/node.ts';
import type { NamedType } from '../../types/index.ts';
import type { FieldLoopHeader, Spread } from '../collections.ts';
import type { WrittenIndented } from '../indented-literals.ts';
import type { Expression } from '../index.ts';

/**
 * `Pair{…}`, `m.Pair<Int>{…}`, or `struct{…}` when `type` is undefined; written indented (§3.2),
 * `Pair:` over its fields, or the fields alone.
 */
export interface StructLiteral extends NodeOf<'StructLiteral'>, WrittenIndented {
  readonly type: NamedType | undefined;
  readonly items: readonly LiteralItem[];
  /**
   * An annotation naming its struct and giving no field (§5.5), written as the name alone or
   * before empty braces: the struct with every field left to its default, none where it has none.
   */
  readonly bare?: true;
}

/**
 * `new Inbox<T>{…}` or `new Inbox<T>:` over its fields: a shared struct's literal, whose value is
 * built in a new cell (§5.4). Only a named struct follows `new`, and nothing takes the literal
 * apart, so it is a kind of its own.
 */
export interface NewStructLiteral extends NodeOf<'NewStructLiteral'>, WrittenIndented {
  readonly type: NamedType;
  readonly items: readonly LiteralItem[];
}

/** A literal giving a struct's fields, after `new` or not. */
export type FieldsLiteral = StructLiteral | NewStructLiteral;

type LiteralItem =
  | FieldInitializer
  | PositionalInitializer
  | Spread
  | StructComprehension
  | Invalid;

/** `first: 1`, or the shorthand `first` (meaning `first: first`) when `value` is undefined. */
export interface FieldInitializer extends NodeOf<'FieldInitializer'> {
  readonly name: Identifier;
  readonly value: Expression | undefined;
}

/**
 * The value of a single-field struct given without its name: `UserId{"u-1"}`, `UserId{(id)}`. A
 * variant is built by its call (§5.3).
 */
export interface PositionalInitializer extends NodeOf<'PositionalInitializer'> {
  readonly value: Expression;
}

/** A struct literal's item naming a field's value, by name or by position. */
export type FieldItem = FieldInitializer | PositionalInitializer;

/**
 * `for k, v in ...x: [k]: e`, the last item of a struct literal: a field of each of `x`'s, named by
 * the loop's key the brackets hold, of `e`'s value in that field's pass (§5.2, §11.2).
 */
export interface StructComprehension extends NodeOf<'StructComprehension'> {
  readonly header: FieldLoopHeader;
  readonly key: Identifier;
  readonly value: Expression;
}

/** The expression an item gives its field: its value, or for the shorthand, its own name. */
export function itemValue(item: FieldItem): Expression {
  return item.kind === 'FieldInitializer' ? (item.value ?? item.name) : item.value;
}

/** The field an item names; undefined for a positional item, which gives a struct's one field. */
export function itemName(item: FieldItem): Identifier | undefined {
  return item.kind === 'FieldInitializer' ? item.name : undefined;
}

/** What opens a struct comprehension, the last item of a struct literal (§5.2). */
export const structComprehensionOpener = 'for' satisfies Word;
