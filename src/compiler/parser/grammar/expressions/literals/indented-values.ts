/**
 * Indented values (§3.2): a struct, map or array value written as an indented block.
 *
 * - A value after `=`, `return` or a key's `:` (`parseValue`) is an indented value when its line
 *   ends there, the block below it, or ends in `T:` or `new T:` naming its type, the block below
 *   that; else it is an expression. Inside brackets no line ends for the parser (§2.1), so no
 *   indented value opens there. A lambda's `:`, a header's and a label's never open one.
 * - The block is read by layout's one block loop (grammar/layout/index.ts), entries separated by
 *   `,` on a line. Its lines stand right of the opening line's indentation, or of the column of the
 *   entries it stands among, which a `- key:` item sets right of its line's.
 * - Entries are told apart by their first tokens alone, never by the type, as a struct literal's
 *   items are (struct-literals.ts): `key: value` or `"key": value`, the shorthand `name`,
 *   `...value`, a struct comprehension, and `- item`, whose `-` starts its line and is followed by
 *   a space or the line's end, so `- -1` is the item −1 and a line starting `-1` holds no entry.
 * - An item's value is an expression, a spread, the anonymous keyed value `- key: value` whose
 *   other entries line up with `key`, or a value on the lines below a `-` or a `- T:`. A name whose
 *   `:` ends the item's line is told by its case, as a pattern's bare name is
 *   (foundation/language/names/naming.ts): `- Point:` names the value's type, `- nested:` is a key
 *   whose value is the block below. An item's expression can't itself start with `- `, which would
 *   read as a nested item on one line.
 * - Its entries decide the literal it is (syntax/expressions/indented-literals.ts), read off them
 *   alone, never the type it is built as. The first entry deciding a form decides it: an item, an
 *   array; a quoted key, a map; a name, a shorthand or a struct comprehension, a struct. A value of
 *   spreads alone, and any below `T:`, is a struct. An entry that literal can't hold is reported
 *   here and left out of it: items among keys, names among quoted ones.
 * - Nothing follows a value: entries after its `T:` on that line are reported, so are lines after
 *   its block by the block they stand in.
 */

import { bindsInPattern } from '../../../../../foundation/language/names/naming.ts';
import { unreachable } from '../../../../../foundation/structures/unreachable.ts';
import type { Span } from '../../../../../foundation/text/span.ts';
import {
  type MapEntry,
  type Spread,
  spreadOpener,
} from '../../../../syntax/expressions/collections.ts';
import type {
  IndentedLiteral,
  ItemDash,
  LeftOutEntry,
} from '../../../../syntax/expressions/indented-literals.ts';
import type { Expression } from '../../../../syntax/expressions/index.ts';
import type { StringLiteral } from '../../../../syntax/expressions/literals/literals.ts';
import {
  type StructLiteral,
  structComprehensionOpener,
} from '../../../../syntax/expressions/structs/index.ts';
import { isStringKind } from '../../../../syntax/tokens/index.ts';
import type { SyntaxNode } from '../../../../syntax/tree/index.ts';
import type { AnchoredSpan } from '../../../../syntax/tree/positions.ts';
import type { NamedType } from '../../../../syntax/types/index.ts';
import { endsLine } from '../../../cursor/tokens.ts';
import { parserDiagnostics } from '../../../diagnostics.ts';
import type { Parser } from '../../../parser.ts';
import { parseBlockBelow } from '../../layout/bodies.ts';
import { type ItemRules, parseLines } from '../../layout/index.ts';
import { skipUntil } from '../../layout/recovery.ts';
import { nested } from '../../nesting.ts';
import { parseLiteral } from '../../parts/literals.ts';
import { parseSpread } from '../spreads.ts';
import { parseStructComprehension, reportAfterComprehension } from './struct-literals.ts';

/**
 * The value after `=`, `return` or a key's `:`, which `opener` starts the line or entry of: an
 * indented value when the line ends here or in `T:`, else an expression.
 */
export function parseValue(parser: Parser, opener: number): Expression {
  if (endsLine(parser.cursor.kind)) {
    return parseBlockValue(parser, opener, undefined);
  }
  return parseNamedValue(parser, opener) ?? parser.expression();
}

/** The type an indented value names, `T` of `T:` or `new T:`, with whether `new` built it. */
interface Named {
  readonly type: NamedType;
  readonly isNew: boolean;
  readonly start: number;
}

/** `T:` or `new T:` and the block below, at `T` or `new`; undefined, reading nothing, elsewhere. */
function parseNamedValue(parser: Parser, opener: number): IndentedLiteral | undefined {
  const named = parser.speculate(() => namedOpening(parser));
  if (named === undefined) {
    return undefined;
  }
  if (!endsLine(parser.cursor.kind)) {
    parser.report(parserDiagnostics.valueAfterOpening(parser.nextSpan));
    skipUntil(parser, []);
  }
  return parseBlockValue(parser, opener, named);
}

function namedOpening(parser: Parser): Named | undefined {
  const { cursor } = parser;
  const { start } = cursor.token.span;
  const isNew = parser.atWord('new') && cursor.kindAt(1) === 'identifier';
  if (isNew) {
    cursor.advance();
  }
  if (!cursor.at('identifier')) {
    return undefined;
  }
  const type = parser.type();
  if (type.kind !== 'NamedType' || cursor.eat(':') === undefined) {
    return undefined;
  }
  return { type, isNew, start };
}

/** The block below an opening, of the type `named` gives, or of none. */
function parseBlockValue(
  parser: Parser,
  opener: number,
  named: Named | undefined,
): IndentedLiteral {
  const items: Items = new Map();
  const { items: read, span } = parseBlockBelow(
    parser,
    entryRules(items),
    columnAbove(parser, opener),
  );
  // The block starts at its first entry's `-`, which that entry's own node leaves out.
  const [first] = read;
  const from = (first === undefined ? undefined : items.get(first)?.dash.span.from) ?? span.from;
  return literalOf(parser, { read, items, named }, { ...span, from });
}

/** An entry written `- value`: its value, its `-`, and the text of both. */
interface Item {
  readonly value: Expression | Spread;
  readonly dash: ItemDash;
  readonly span: AnchoredSpan;
}

/**
 * The items among a block's entries, by the node read for each: layout reads a list of nodes
 * (`ItemRules`, whose items carry spans, segments and annotations), and an item's node is its
 * value, so what else was read of it stands here until the block closes.
 */
type Items = Map<SyntaxNode, Item>;
type Entry = Exclude<LeftOutEntry, Expression> | Expression;

interface Block {
  readonly read: readonly Entry[];
  readonly items: Items;
  readonly named: Named | undefined;
}

/** What a literal is written as, and what an entry is written as. */
type LiteralForm = 'struct' | 'map' | 'array';
type EntryForm = 'item' | 'quoted' | 'named' | 'spread' | 'comprehension' | 'invalid';

function formOfEntry(entry: Entry, items: Items): EntryForm {
  if (items.has(entry)) {
    return 'item';
  }
  switch (entry.kind) {
    case 'MapEntry':
      return 'quoted';
    case 'FieldInitializer':
      return 'named';
    case 'Spread':
      return 'spread';
    case 'StructComprehension':
      return 'comprehension';
    default:
      return 'invalid';
  }
}

/** The form the first deciding entry of a block naming no type gives it (banner). */
function formDecidedBy(deciding: EntryForm | undefined): LiteralForm {
  if (deciding === 'item') {
    return 'array';
  }
  return deciding === 'quoted' ? 'map' : 'struct';
}

/**
 * The literal `block`'s entries write (banner), a struct comprehension's place among them reported
 * as in a struct literal, and each entry the literal can't hold.
 */
function literalOf(
  parser: Parser,
  { read, items, named }: Block,
  span: AnchoredSpan,
): IndentedLiteral {
  const spanOf = (entry: Entry) => items.get(entry)?.span ?? entry.span;
  const forms = read.map((entry) => formOfEntry(entry, items));
  reportAfterComprehension(
    parser,
    // An item is no spread beside the comprehension, whatever its value.
    read.map((entry, at) => ({
      kind: forms[at] === 'item' ? 'item' : entry.kind,
      span: spanOf(entry),
    })),
  );
  const deciding = forms.find((each) => each !== 'spread' && each !== 'invalid');
  const form = named === undefined ? formDecidedBy(deciding) : 'struct';
  const elements: Item['value'][] = [];
  const entries: (MapEntry | Spread)[] = [];
  const fields: StructLiteral['items'][number][] = [];
  const leftOut: Entry[] = [];
  read.forEach((entry, at) => {
    const item = items.get(entry);
    if (form === 'array' && item !== undefined) {
      elements.push(item.value);
    } else if (form === 'map' && item === undefined && isMapEntry(entry)) {
      entries.push(entry);
    } else if (form === 'struct' && item === undefined && isStructItem(entry)) {
      fields.push(entry);
    } else {
      leftOut.push(entry);
      const written = forms[at] ?? 'invalid';
      if (written !== 'invalid') {
        parser.report(leftOutDiagnostic(written, form, parser.textSpanOf(spanOf(entry))));
      }
    }
  });
  const written = { leftOut, dashes: read.flatMap((entry) => items.get(entry)?.dash ?? []) };
  if (form === 'array') {
    return { kind: 'ArrayLiteral', span, elements, ...written };
  }
  if (form === 'map') {
    return { kind: 'MapLiteral', span, entries, ...written };
  }
  if (named === undefined) {
    return { kind: 'StructLiteral', span, type: undefined, items: fields, ...written };
  }
  return {
    kind: named.isNew ? 'NewStructLiteral' : 'StructLiteral',
    span: parser.spanFrom(named.start),
    type: named.type,
    items: fields,
    ...written,
  };
}

/** Whether a map holds `entry`: a quoted key or a spread. */
function isMapEntry(entry: Entry): entry is MapEntry | Spread {
  return entry.kind === 'MapEntry' || entry.kind === 'Spread';
}

/** Whether a struct holds `entry`: a name, a shorthand, a spread, a comprehension, or an error. */
function isStructItem(entry: Entry): entry is Extract<Entry, StructLiteral['items'][number]> {
  return (
    entry.kind === 'FieldInitializer' ||
    entry.kind === 'Spread' ||
    entry.kind === 'StructComprehension' ||
    entry.kind === 'Invalid'
  );
}

function leftOutDiagnostic(entry: EntryForm, form: LiteralForm, span: Span) {
  if (entry === 'item') {
    return parserDiagnostics.itemAmongKeys(span, form === 'map' ? 'map' : 'struct');
  }
  if (form === 'array') {
    return parserDiagnostics.keyAmongItems(span);
  }
  switch (entry) {
    case 'quoted':
      return parserDiagnostics.quotedKeyInStruct(span);
    case 'comprehension':
      return parserDiagnostics.comprehensionInMap(span);
    default:
      return parserDiagnostics.nameAmongQuotedKeys(span);
  }
}

/**
 * The column a value's lines stand right of: its opening line's indentation, or the column of the
 * entries it stands among where that is further right (a `- key:` item's).
 */
function columnAbove(parser: Parser, opener: number): number {
  const { cursor } = parser;
  return Math.max(
    parser.indentationAt(opener),
    cursor.blockColumn ?? cursor.enclosingBlockColumn ?? 0,
  );
}

/** Entries nest through their values, so each descends a level (nesting.ts). */
function entryRules(items: Items): ItemRules<Entry> {
  return {
    parseItem: (parser) => nested(parser, () => parseEntry(parser, items)),
    separator: ',',
    annotate: undefined,
  };
}

function parseEntry(parser: Parser, items: Items): Entry {
  const { cursor } = parser;
  const { start } = cursor.token.span;
  if (atItem(parser)) {
    cursor.advance();
    const dash: ItemDash = { kind: 'ItemDash', span: parser.spanFrom(start) };
    const value = parseItemValue(parser, start);
    items.set(value, { value, dash, span: parser.spanFrom(start) });
    return value;
  }
  if (cursor.at(spreadOpener)) {
    return parseSpread(parser);
  }
  if (cursor.at(structComprehensionOpener)) {
    return parseStructComprehension(parser);
  }
  const next = cursor.kindAt(1);
  if (cursor.at('identifier') && next === ':') {
    const name = parser.identifier();
    cursor.advance();
    const value = parseValue(parser, start);
    return { kind: 'FieldInitializer', span: parser.spanFrom(start), name, value };
  }
  if (cursor.at('identifier') && (next === ',' || endsLine(next))) {
    const name = parser.identifier();
    return { kind: 'FieldInitializer', span: name.span, name, value: undefined };
  }
  if (isStringKind(cursor.kind) && next === ':') {
    const key = parseKey(parser);
    cursor.advance();
    const value = parseValue(parser, start);
    return { kind: 'MapEntry', span: parser.spanFrom(start), key, value };
  }
  if (atLineStart(parser, '-')) {
    const dash = cursor.advance();
    const operand = cursor.advance();
    parser.report(parserDiagnostics.dashGluedToItem({ start, end: operand.span.end }));
    return { kind: 'Invalid', span: parser.spanFrom(dash.span.start) };
  }
  parser.reportExpected(
    "an entry: 'key: value', a name, '...value', '- item' or a struct comprehension",
  );
  return { kind: 'Invalid', span: parser.spanFrom(start) };
}

function parseKey(parser: Parser): StringLiteral {
  const key = parseLiteral(parser);
  return key.kind === 'StringLiteral' ? key : unreachable('A quoted key denotes a String.');
}

/**
 * Whether a `-` opening an item comes next: first on its line, a space or the line's end after it.
 */
function atItem(parser: Parser): boolean {
  return atLineStart(parser, '-') && !gluedToNext(parser);
}

/** Whether `kind` comes next, first on its line. */
function atLineStart(parser: Parser, kind: '-'): boolean {
  const { token } = parser.cursor;
  return token.kind === kind && token.firstOnLine;
}

/** Whether the token at the cursor touches the one after it, as `-1`'s `-` does. */
function gluedToNext(parser: Parser): boolean {
  const { cursor } = parser;
  const next = cursor.peek(1);
  return !endsLine(next.kind) && next.span.start === cursor.token.span.end;
}

/** The value of `- value`, after its `-` at `dash`. */
function parseItemValue(parser: Parser, dash: number): Expression | Spread {
  const { cursor } = parser;
  if (endsLine(parser.cursor.kind)) {
    return parseBlockValue(parser, dash, undefined);
  }
  if (cursor.at(spreadOpener)) {
    return parseSpread(parser);
  }
  if (cursor.at('-') && !gluedToNext(parser)) {
    parser.report(parserDiagnostics.itemStartingWithDash(cursor.token.span));
  }
  if (startsKeyedValue(parser)) {
    return parseKeyedValue(parser);
  }
  return parseNamedValue(parser, dash) ?? parser.expression();
}

/**
 * Whether `key: value` follows an item's `-`: a name or a String, then `:`. A name whose `:` ends
 * the line is the `T:` of a value below where its case names a type, as `- Point:` does, and a key
 * whose value is the block below where it binds as a pattern's bare name would (`- nested:`).
 */
function startsKeyedValue(parser: Parser): boolean {
  const { cursor } = parser;
  if (cursor.kindAt(1) !== ':') {
    return false;
  }
  if (isStringKind(cursor.kind)) {
    return true;
  }
  const after = cursor.kindAt(2);
  const opensBlock = endsLine(after);
  return cursor.at('identifier') && (!opensBlock || bindsInPattern(parser.textOf(cursor.token)));
}

/** `key: value` after an item's `-`, with the entries below it lined up with `key`. */
function parseKeyedValue(parser: Parser): IndentedLiteral {
  const { cursor } = parser;
  const { start } = cursor.token.span;
  const column = parser.columnOf(cursor.token);
  const items: Items = new Map();
  const { items: read } = cursor.inBlock(column, () => parseLines(parser, entryRules(items)));
  return literalOf(parser, { read, items, named: undefined }, parser.spanFrom(start));
}
