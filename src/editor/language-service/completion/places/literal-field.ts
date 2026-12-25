/**
 * A literal field's place: where a struct literal's item names its field, the fields
 * the literal builds that its other items don't give (§5.2), by the checker's one rule of which
 * field an item gives (struct-items.ts), so a value given by position counts; none for a literal
 * checking found no declared fields for. An indented value's entry (§3.2) is the same place, read
 * through the literal checking built it as: a struct's fields, or the keys a map's key type
 * spells, quoted.
 *
 * Right after its `{`, a struct literal building one field also takes that field's value without
 * its name (§5.2), so a value may stand there too, and what an expression starts with is offered
 * beside the field when completion is invoked (grammar/expression.ts); typing the `{` asks for
 * fields alone. Braces after a variant's name build nothing, a variant
 * being built by its call (§5.3), so they offer no field. A visible variable named like a field
 * not given yet is offered too, as the shorthand writing both (`Pair{first}`); the leading spread
 * and a struct comprehension's `for` only where they may stand, the first item and an indented
 * value's last entry (§5.2: spread first, fields, comprehension last).
 */

import { nameableField } from '../../../../compiler/checker/surface/fields/checked-keys.ts';
import { itemField } from '../../../../compiler/checker/surface/fields/struct-items.ts';
import type { FieldMember, Type } from '../../../../compiler/checker/types/type/index.ts';
import { membersOf } from '../../../../compiler/checker/types/type/index.ts';
import { spreadOpener } from '../../../../compiler/syntax/expressions/collections.ts';
import type {
  IndentedEntry,
  IndentedValue,
} from '../../../../compiler/syntax/expressions/indented-values/index.ts';
import type {
  FieldItem,
  FieldsLiteral,
} from '../../../../compiler/syntax/expressions/structs/index.ts';
import {
  itemName,
  structComprehensionOpener,
} from '../../../../compiler/syntax/expressions/structs/index.ts';
import { takesApartInto } from '../../../../compiler/syntax/statements/targets.ts';
import type { SyntaxNode, SyntaxTree } from '../../../../compiler/syntax/tree/index.ts';
import { spanIn } from '../../../../compiler/syntax/tree/positions.ts';
import { ancestorsOf } from '../../../../compiler/syntax/tree/traversal.ts';
import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import type { Candidate } from '../candidate.ts';
import { type Cursor, writingStart } from '../cursor.ts';
import { placeholderChecker } from '../placeholder/check.ts';
import { type ParsedPlace, writtenText } from '../placeholder/index.ts';
import { visibleNames } from '../visible.ts';
import { expressionCandidates } from './grammar/expression.ts';
import { wordCandidates } from './grammar/words.ts';

type LiteralFieldPlace = Extract<ParsedPlace, { readonly kind: 'literalField' }>;

/**
 * The literal in braces, or the indented value, whose item or entry the cursor writes; no item
 * where the cursor writes no name and the placeholder only joined the next item's first name
 * (`Pair{‸first: a}`), which gives its field as written.
 */
interface WrittenItem {
  readonly literal: FieldsLiteral | IndentedValue;
  readonly item: SyntaxNode | undefined;
  readonly opens: boolean;
}

function writtenItem({ before, name }: Cursor, { parsed }: LiteralFieldPlace): WrittenItem {
  const at = parsed.chain.findLastIndex(
    (node) => isFieldsLiteral(node) || node.kind === 'IndentedValue',
  );
  const literal = parsed.chain[at];
  const joined = parsed.chain.at(-1);
  const isNext = name === undefined && joined?.kind === 'Identifier' && writtenText(joined) !== '';
  return isFieldsLiteral(literal) || literal?.kind === 'IndentedValue'
    ? { literal, item: isNext ? undefined : parsed.chain[at + 1], opens: before?.kind === '{' }
    : unreachable('A literal field is written in a literal.');
}

function isFieldsLiteral(node: SyntaxNode | undefined): node is FieldsLiteral {
  return node?.kind === 'StructLiteral' || node?.kind === 'NewStructLiteral';
}

export function offerLiteralFields(cursor: Cursor, place: LiteralFieldPlace): readonly Candidate[] {
  const written = writtenItem(cursor, place);
  const { literal, item } = written;
  const { tree } = place.parsed;
  const body = placeholderChecker(cursor, tree).lookup.bodyHolding(cursor.module, literal);
  const built = literal.kind === 'IndentedValue' ? body?.coreOf(literal) : literal;
  const items = literal.kind === 'IndentedValue' ? literal.entries : literal.items;
  const start = writingStart(cursor);
  const ended = items.some(
    (each) => each.kind === 'StructComprehension' && spanIn(tree, each.span).end <= start,
  );
  if (ended) {
    // A struct comprehension is its literal's last item (§5.2): nothing may follow it.
    return [];
  }
  const others = items.flatMap((each) => {
    if (each === item || !isFieldItem(each)) {
      return [];
    }
    const named = itemName(each);
    return [named && { ...named, text: writtenText(named) }];
  });
  if (built?.kind === 'MapLiteral') {
    const keys = items.flatMap((each) =>
      each !== item && each.kind === 'QuotedEntry' ? [each.key.value] : [],
    );
    return mapKeys(body?.typeOf(built), keys);
  }
  const fields =
    built === undefined || !isFieldsLiteral(built) ? [] : (body?.literalFieldsOf(built) ?? []);
  const given = new Set(others.map((named) => fields[itemField(named, fields)]));
  const left = fields.filter((field) => !given.has(field));
  // A literal naming a type takes no more items once it has no field left to give, or none known
  // (`Nope{‸}`); an anonymous struct's fields are its items. A target takes fields alone (§4.5).
  const anonymous = literal.kind === 'StructLiteral' && literal.type === undefined;
  const opens = (left.length > 0 || anonymous) && !isAssignmentTarget(tree, literal);
  const openers = opens ? itemOpeners(cursor, tree, written, items) : [];
  return literalItems(cursor, place, { fields, left, openers, opens: written.opens });
}

/**
 * What may open the item `place` writes among `items` besides a field (§5.2): the leading spread
 * where the first item stands, and the `for` of a struct comprehension where an indented value's
 * last entry stands, beside no spread. Braces take no `for`: after their `,` the list is exactly the
 * fields left, and invoked or typed it is one list (docs/work/done/completion LI-02, LI-05, TR-07).
 */
function itemOpeners(
  cursor: Cursor,
  tree: SyntaxTree,
  { literal, item, opens }: WrittenItem,
  items: readonly (FieldsLiteral['items'][number] | IndentedEntry)[],
): readonly string[] {
  const besides = items.filter((each) => each !== item);
  const start = writingStart(cursor);
  const startsItems = besides.length === 0 && (opens || literal.kind === 'IndentedValue');
  const endsItems = besides.every(
    (each) => spanIn(tree, each.span).start < start && each.kind !== 'Spread',
  );
  return [
    ...(startsItems ? [spreadOpener] : []),
    ...(endsItems && literal.kind === 'IndentedValue' ? [structComprehensionOpener] : []),
  ];
}

/** Whether `literal` is an assignment's target or a part of one, which no value builds (§4.5). */
function isAssignmentTarget(tree: SyntaxTree, literal: FieldsLiteral | IndentedValue): boolean {
  const assignment = ancestorsOf(tree, literal).find((node) => node.kind === 'Assignment');
  return assignment?.targets.some((target) => takesApartInto(target, literal)) ?? false;
}

function isFieldItem(item: FieldsLiteral['items'][number] | IndentedEntry): item is FieldItem {
  return item.kind === 'FieldInitializer' || item.kind === 'PositionalInitializer';
}

/**
 * The keys an indented map's key type spells (§3.2) that its other entries don't give: each String
 * literal among its members, quoted.
 */
function mapKeys(type: Type | undefined, given: readonly string[]): readonly Candidate[] {
  const key = type?.kind === 'nominal' ? type.arguments[0] : undefined;
  const taken = new Set(given);
  return (key === undefined ? [] : membersOf(key)).flatMap((member): readonly Candidate[] =>
    member.kind === 'literal' && typeof member.value === 'string' && !taken.has(member.value)
      ? [{ name: JSON.stringify(member.value), subject: { kind: 'literal', type: member } }]
      : [],
  );
}

/** What a literal's item may start with, as the literal's own braces and items say. */
interface LiteralItemSlot {
  /** The fields the literal builds. */
  readonly fields: readonly FieldMember[];
  /** Those its other items don't give. */
  readonly left: readonly FieldMember[];
  /** What may open the item besides a field (`itemOpeners`). */
  readonly openers: readonly string[];
  readonly opens: boolean;
}

/**
 * The candidates for an item of a literal building `fields`: those `left`, each after a variable
 * that would write it as shorthand; what else may open the item; and, after the `{` of a struct
 * literal building one field, invoked, the values it may take unnamed.
 */
function literalItems(
  cursor: Cursor,
  place: LiteralFieldPlace,
  { fields, left, openers, opens }: LiteralItemSlot,
): readonly Candidate[] {
  const variables = visibleNames(cursor, (entity) => entity.kind === 'variable');
  const offered = left
    .filter((field) => nameableField(cursor.checker, cursor.module, field))
    .flatMap((field): readonly Candidate[] => [
      ...variables.filter((variable) => variable.name === field.name),
      { name: field.name, subject: { kind: 'field', field } },
    ]);
  const takesValue = opens && fields.length === 1 && cursor.trigger === undefined;
  const values = takesValue ? expressionCandidates(cursor, place) : [];
  return [...offered, ...wordCandidates(openers), ...values];
}
