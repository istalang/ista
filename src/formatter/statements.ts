/**
 * Statements and blocks (spec §7.1, §10.1, §16). A block's statements stand one per line: `;` parts
 * statements only inside braces (expressions/branches.ts), so a block never prints them on one
 * line.
 *
 */

import type { builders } from 'prettier/doc';
import type { Block, Statement } from '../compiler/syntax/statements/index.ts';
import type { FieldLoop, For, While } from '../compiler/syntax/statements/loops.ts';
import type { SyntaxNode } from '../compiler/syntax/tree/index.ts';
import { opened } from './expressions/indented-values.ts';
import { annotated, body } from './layout/bodies.ts';
import { compactGroup } from './layout/compact.ts';
import { itemLines } from './layout/item-lines.ts';
import { joined } from './layout/lists.ts';
import type { Printer, Printers } from './printer.ts';

type StatementKind = Exclude<Statement | Block, { kind: 'FunctionDeclaration' }>;

/** A loop under its label: `head`, then its body, which a short one keeps on the head's line. */
function loop(printer: Printer, node: For | FieldLoop | While, head: builders.Doc): builders.Doc {
  const label = node.label === undefined ? '' : [printer.print(node.label), ': '];
  return annotated(printer, node, compactGroup([label, head, ':', body(printer, node.body)]));
}

function jump(printer: Printer, keyword: string, target: SyntaxNode | undefined): builders.Doc {
  return target === undefined ? keyword : opened(printer, keyword, target);
}

// biome-ignore-start lint/style/useNamingConvention: the keys are the tree's node kinds.
export const statementPrinters: Printers<StatementKind> = {
  Block: (printer, node) => itemLines(printer, node.statements),
  ExpressionStatement: (printer, node) => annotated(printer, node, printer.print(node.expression)),
  VariableDeclaration: (printer, node) =>
    annotated(printer, node, [
      node.isTransient ? 'transient ' : '',
      node.isMutable ? 'let ' : 'const ',
      joined(printer, ', ', node.targets),
      node.type === undefined ? '' : [': ', printer.print(node.type)],
      ' ',
      opened(printer, '=', node.initializer),
    ]),
  Assignment: (printer, node) =>
    annotated(printer, node, [
      joined(printer, ', ', node.targets),
      ' ',
      opened(printer, node.operator, node.value),
    ]),
  Return: (printer, node) => annotated(printer, node, jump(printer, 'return', node.value)),
  Break: (printer, node) => annotated(printer, node, jump(printer, 'break', node.label)),
  Continue: (printer, node) => annotated(printer, node, jump(printer, 'continue', node.label)),
  For: (printer, node) =>
    loop(printer, node, [
      'for ',
      joined(printer, ', ', node.targets),
      ' in ',
      printer.print(node.iterable),
    ]),
  FieldLoop: (printer, node) => loop(printer, node, ['for ', printer.print(node.header)]),
  While: (printer, node) => loop(printer, node, ['while ', printer.print(node.condition)]),
  Drop: (printer, node) => annotated(printer, node, ['drop ', printer.print(node.value)]),
};
// biome-ignore-end lint/style/useNamingConvention: the keys are the tree's node kinds.
