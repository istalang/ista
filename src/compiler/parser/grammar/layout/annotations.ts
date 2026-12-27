/**
 * Annotations (§5.5): parsing `@…`, and attaching annotations to the item they apply to.
 *
 * An annotation's value is parsed as a postfix expression, the same grammar as a struct literal,
 * and then held to the shape the spec allows: a possibly qualified struct name, with type arguments
 * or not, bare or followed by `{…}`. Anything else, such as a call, is reported but kept, so the
 * tree shows what was written. A struct named alone is its literal giving no field (`bare`), and
 * so is one before empty braces, so everything after the parser reads one form for `@Name` and
 * `@Name{}`, each field its default, and the formatter writes the first;
 * a name cased as a value's is a constant's, read as it is (§4.1 gives types and values their
 * cases). An annotation compares nothing, so a `<` after its name is always
 * type arguments, even where what follows on the line could go on with a comparison: its item,
 * `@Tag<Int> fn f()`.
 *
 * Attaching adds the annotations to an item already parsed, and widens its span over them, so no
 * item parser has to know about annotations. It makes the item anew, so a function's body, which
 * the tree holds by its function (syntax/tree/index.ts), moves to the function made. Annotations
 * nothing can take are reported and kept in an Invalid node, which holds them; where that is,
 * layout decides (index.ts).
 */

import type { Diagnostic } from '../../../../foundation/diagnostics/diagnostic.ts';
import { casedAsType } from '../../../../foundation/language/names/naming.ts';
import type { Span } from '../../../../foundation/text/span.ts';
import { annotationPath, qualifiedPath } from '../../../syntax/expressions/access/index.ts';
import type { Expression } from '../../../syntax/expressions/index.ts';
import type { StructLiteral } from '../../../syntax/expressions/structs/index.ts';
import type { Annotatable, Annotation } from '../../../syntax/items.ts';
import type { SyntaxNode } from '../../../syntax/tree/index.ts';
import { type Invalid, lastName } from '../../../syntax/tree/node.ts';
import { spanAcross, spanCovering } from '../../../syntax/tree/positions.ts';
import { parserDiagnostics } from '../../diagnostics.ts';
import type { Parser } from '../../parser.ts';

/** What opens an annotation. */
export const annotationOpener = '@';

/** The annotation at the cursor's `@`, or undefined where none starts. */
export function parseAnnotation(parser: Parser): Annotation | undefined {
  const at = parser.cursor.eat(annotationOpener);
  if (at === undefined) {
    return undefined;
  }
  const head = parser.expression('postfix');
  const applied = parser.typeApplication(head);
  const written = applied === undefined ? head : parser.continueExpression(applied, 'postfix');
  const value = bareLiteral(written) ?? written;
  if (value.kind !== 'Missing' && annotationPath(value) === undefined) {
    parser.report(parserDiagnostics.invalidAnnotation(parser.textSpanOf(value.span)));
  }
  return { kind: 'Annotation', span: parser.spanFrom(at.span.start), value };
}

/**
 * The literal giving no field `value` is, where it names a struct alone or before empty braces
 * (the banner); undefined for any other.
 */
function bareLiteral(value: Expression): StructLiteral | undefined {
  if (value.kind === 'StructLiteral') {
    return value.type !== undefined && value.items.length === 0
      ? { ...value, bare: true }
      : undefined;
  }
  const applied = value.kind === 'TypeApplication' ? value : undefined;
  const path = qualifiedPath(applied?.target ?? value);
  if (path === undefined || !casedAsType(lastName(path).text)) {
    return undefined;
  }
  const { span } = value;
  const typeArguments = applied?.typeArguments ?? [];
  const type = { kind: 'NamedType', span, path, typeArguments } as const;
  return { kind: 'StructLiteral', span, type, items: [], bare: true };
}

/**
 * The item with `annotations` (in source order) attached, its span widened over them. An Invalid
 * item stays Invalid and simply covers them too.
 */
export function attachAnnotations<Item extends SyntaxNode & Annotatable>(
  parser: Parser,
  item: Item | Invalid,
  annotations: readonly Annotation[],
): Item | Invalid {
  const span = spanCovering(item.span, ...annotations.map((annotation) => annotation.span));
  if (item.kind === 'Invalid') {
    return { kind: 'Invalid', span, annotations };
  }
  const annotated = { ...item, span, annotations };
  if (item.kind === 'FunctionDeclaration' && annotated.kind === 'FunctionDeclaration') {
    parser.bodies.move(item, annotated);
  }
  return annotated;
}

/** Annotations that can't apply to anything: reported once, and kept in an Invalid node. */
export function rejectAnnotations(
  parser: Parser,
  annotations: readonly Annotation[],
  diagnostic: (span: Span) => Diagnostic,
): Invalid[] {
  const [first] = annotations;
  const last = annotations.at(-1);
  if (first === undefined || last === undefined) {
    return [];
  }
  const span = spanAcross(first.span, last.span);
  parser.report(diagnostic(parser.textSpanOf(span)));
  return [{ kind: 'Invalid', span, annotations }];
}
