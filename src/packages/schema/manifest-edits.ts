/**
 * Editing a root manifest's links (proposal 18, Commands): what `ista add`, `remove` and `update`
 * change in `package.ista`, as edits to the text the user wrote, never a manifest written anew, so
 * every other line, comment and spelling stays. The caller formats the result, which makes it
 * canonical.
 *
 * Edits go by the syntax tree, entry by entry, in the form the toolchain writes and a manifest
 * usually has: `const package = Package:` with one field per line, and `links:` with one quoted
 * entry per line, empty as `[:]` or absent. A manifest written otherwise (braces, a links map
 * built elsewhere) is reported for a hand edit rather than guessed at. A new link is written as its
 * variant named bare (`Git(…)`), which the map's `Source` type admits, so no import changes.
 */

import type { MapEntry, MapLiteral } from '../../compiler/syntax/expressions/collections.ts';
import { isBlockMissing, isIndented } from '../../compiler/syntax/expressions/indented-literals.ts';
import { type Expression, unparenthesized } from '../../compiler/syntax/expressions/index.ts';
import type { StringLiteral } from '../../compiler/syntax/expressions/literals/literals.ts';
import { isFieldsLiteral } from '../../compiler/syntax/expressions/structs/built-types.ts';
import type { FieldInitializer } from '../../compiler/syntax/expressions/structs/index.ts';
import { topLevelConstant } from '../../compiler/syntax/statements/top-level-constants.ts';
import type { SyntaxTree } from '../../compiler/syntax/tree/index.ts';
import { spanIn } from '../../compiler/syntax/tree/positions.ts';
import { type LinkKey, linkKeyOf } from '../../foundation/language/names/package-paths.ts';
import { stringLiteralOf } from '../../foundation/language/string-literals.ts';
import { type Edit, insertion } from '../../foundation/text/edits.ts';
import {
  indentationAt,
  lineBreakLength,
  lineEndAt,
  lineStartAt,
} from '../../foundation/text/line-map.ts';
import type { Span } from '../../foundation/text/span.ts';
import type { Source } from '../manifest.ts';
import { manifestConstant } from './codec/manifest.ts';
import { sourceCodec } from './codec/source.ts';
import { bareVariantText } from './schema-text.ts';

/** The links to drop from a root manifest, and those to add, each by its key. */
export interface LinkChange {
  readonly remove: ReadonlySet<LinkKey>;
  readonly add: ReadonlyMap<LinkKey, Source>;
}

/** The edits making a change, or why the manifest must be edited by hand. */
export type LinkEdits =
  | { readonly kind: 'edits'; readonly edits: readonly Edit[] }
  | { readonly kind: 'byHand'; readonly reason: string };

/** How much deeper than its field a new links block's entries go; the formatter settles it. */
const blockIndent = 4;

/** The edits to the text `tree` was parsed from that make `change` to its links. */
export function linkEdits(tree: SyntaxTree, change: LinkChange): LinkEdits {
  const { text } = tree.source;
  const declared = topLevelConstant(tree, manifestConstant);
  const value =
    declared?.declaration.initializer === undefined
      ? undefined
      : unparenthesized(declared.declaration.initializer);
  if (
    value === undefined ||
    !isIndented(value) ||
    !isFieldsLiteral(value) ||
    value.items.length === 0
  ) {
    return byHand('its `const package` is written as `Package:` with one field per line');
  }
  const links = value.items.find(
    (entry): entry is FieldInitializer =>
      entry.kind === 'FieldInitializer' && entry.name.text === 'links',
  );
  const at = (span: FieldInitializer['span']) => spanIn(tree, span);
  if (links === undefined) {
    const last = at(value.items.at(-1)?.span ?? value.span);
    const fieldIndent = indentationAt(text, at(value.items[0]?.span ?? value.span).start);
    const block = entriesText([...change.add], fieldIndent + blockIndent);
    return block === ''
      ? { kind: 'edits', edits: [] }
      : edits([insertion(lineEndAt(text, last.end), `\n${' '.repeat(fieldIndent)}links:${block}`)]);
  }
  const written = links.value === undefined ? undefined : unparenthesized(links.value);
  const fieldIndent = indentationAt(text, at(links.span).start);
  if (isEmptyCollection(written)) {
    const block = entriesText([...change.add], fieldIndent + blockIndent);
    const field = at(links.span);
    return block === ''
      ? { kind: 'edits', edits: [] }
      : edits([{ span: { start: at(links.name.span).end, end: field.end }, text: `:${block}` }]);
  }
  const block = written === undefined ? undefined : quotedEntriesOf(written);
  if (block === undefined) {
    return byHand('its `links` are written with one quoted entry per line, or as `[:]`');
  }
  return entryEdits(tree, text, { links, block, fieldIndent }, change);
}

/** The edits to a links block written entry by entry. */
function entryEdits(
  tree: SyntaxTree,
  text: string,
  {
    links,
    block,
    fieldIndent,
  }: { links: FieldInitializer; block: readonly QuotedEntry[]; fieldIndent: number },
  change: LinkChange,
): LinkEdits {
  const entries = block.map((entry) => ({
    key: linkKeyOf(entry.key.value),
    span: spanIn(tree, entry.span),
  }));
  const removed = entries.filter(({ key }) => key.kind === 'key' && change.remove.has(key.key));
  const kept = entries.filter((entry) => !removed.includes(entry));
  if (kept.length === 0 && change.add.size === 0) {
    const field = spanIn(tree, links.span);
    const name = spanIn(tree, links.name.span);
    return edits([{ span: { start: name.end, end: field.end }, text: ': [:]' }]);
  }
  const indent = indentationAt(text, entries[0]?.span.start ?? 0) || fieldIndent + blockIndent;
  const removals = removed.map(({ span }) => ({ span: wholeLines(text, span), text: '' }));
  const lastKept = kept.at(-1);
  const added = [...change.add].map(([key, source]) => entryText(key, source, indent));
  if (added.length === 0) {
    return edits(removals);
  }
  // New entries follow the last one kept; with none kept, they open the block.
  const addition =
    lastKept === undefined
      ? insertion(lineStartAt(text, entries[0]?.span.start ?? 0), `${added.join('\n')}\n`)
      : insertion(lineEndAt(text, lastKept.span.end), `\n${added.join('\n')}`);
  return edits([...removals, addition]);
}

/** A map's entry under a quoted key, as an indented block writes one (§3.2). */
type QuotedEntry = MapEntry & { readonly key: StringLiteral };

/** The entries of `value`, a block of quoted entries alone, or one standing over no block yet. */
function quotedEntriesOf(value: Expression): readonly QuotedEntry[] | undefined {
  if (!isIndented(value) || value.leftOut.length > 0) {
    return undefined;
  }
  if (isBlockMissing(value)) {
    return [];
  }
  return value.kind === 'MapLiteral' && value.entries.every(isQuoted) ? value.entries : undefined;
}

function isQuoted(entry: MapLiteral['entries'][number]): entry is QuotedEntry {
  return entry.kind === 'MapEntry' && entry.key.kind === 'StringLiteral';
}

/** Whether `value` is an empty map or array literal, `[:]` or `[]`. */
function isEmptyCollection(value: Expression | undefined): boolean {
  return (
    (value?.kind === 'MapLiteral' && value.entries.length === 0) ||
    (value?.kind === 'ArrayLiteral' && value.elements.length === 0)
  );
}

/** A links block of `links`, each entry on its own line at `indent`; empty for none. */
function entriesText(links: readonly (readonly [LinkKey, Source])[], indent: number): string {
  return links.map(([key, source]) => `\n${entryText(key, source, indent)}`).join('');
}

function entryText(key: LinkKey, source: Source, indent: number): string {
  return `${' '.repeat(indent)}${stringLiteralOf(key)}: ${bareVariantText(sourceCodec.write(source))}`;
}

/** The lines `span` covers, from the start of its first to the line break ending its last. */
function wholeLines(text: string, span: Span): Span {
  const end = lineEndAt(text, span.end);
  return { start: lineStartAt(text, span.start), end: end + lineBreakLength(text, end) };
}

function edits(list: readonly Edit[]): LinkEdits {
  return { kind: 'edits', edits: list };
}

function byHand(reason: string): LinkEdits {
  return { kind: 'byHand', reason };
}
