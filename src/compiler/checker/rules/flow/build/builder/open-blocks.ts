/**
 * A block of a flow while it is built (flow-builder.ts): its operations, the statements beginning
 * in it and its exit, each still to be added to.
 *
 * - **A statement begins at a position among the operations,** so taking operations back, as a
 *   constant folded of them does, takes back with them the statements begun past what is left:
 *   their code is one constant now, which begins nothing.
 */

import type { SyntaxNode } from '../../../../../syntax/tree/index.ts';
import type {
  Exit,
  FlowBlock,
  Operation,
  StatementStart,
} from '../../../../surface/flow/flow-ir.ts';

export interface OpenBlock {
  readonly operations: Operation[];
  readonly starts: StatementStart[];
  exit: Exit | undefined;
}

/** A block with nothing in it yet. */
export function openBlock(): OpenBlock {
  return { operations: [], starts: [], exit: undefined };
}

/** `statement` begins where `block` stands (flow-ir.ts `FlowBlock.starts`). */
export function beginIn(block: OpenBlock, statement: SyntaxNode): void {
  block.starts.push({ before: block.operations.length, statement });
}

/** Takes back the last `count` operations of `block` (the banner). */
export function takeBack(block: OpenBlock, count: number): void {
  block.operations.length -= count;
  while ((block.starts.at(-1)?.before ?? 0) > block.operations.length) {
    block.starts.pop();
  }
}

/** `block` as built: one never ended stops, no path going on from it. */
export function builtBlock({ operations, starts, exit }: OpenBlock): FlowBlock {
  return { operations, starts, exit: exit ?? { kind: 'stop' } };
}
