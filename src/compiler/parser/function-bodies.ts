/**
 * The body of each function a parse made, held apart from the function as the tree holds it
 * (syntax/tree/index.ts).
 *
 * An attempt undone takes its records back, as it takes back the cursor and its reports
 * (parser.ts), so a parse that reported nothing recorded exactly the bodies its tree holds. Recovery
 * lets go of functions in more places than can be listed, each with a report, so a parse that
 * reported takes those its nodes still reach (incremental/held-bodies.ts).
 */

import { type FunctionDeclaration, nestedFunctionSpan } from '../syntax/declarations/functions.ts';
import type { Block } from '../syntax/statements/index.ts';
import type { SyntaxNode } from '../syntax/tree/index.ts';
import type { AnchoredSpan } from '../syntax/tree/positions.ts';

export class FunctionBodies {
  readonly #bodies = new Map<FunctionDeclaration, Block>();
  /** What takes back each change made since the outermost open attempt began, oldest first. */
  readonly #undoing: (() => void)[] = [];
  #attempts = 0;

  /** Every body recorded, functions the parser let go of since included. */
  get recorded(): ReadonlyMap<FunctionDeclaration, Block> {
    return this.#bodies;
  }

  /** Records `body` as `declaration`'s. */
  add(declaration: FunctionDeclaration, body: Block): void {
    this.#bodies.set(declaration, body);
    this.#undoneBy(() => this.#bodies.delete(declaration));
  }

  /** Gives `from`'s body, if it has one, to `to`, the same function made anew. */
  move(from: FunctionDeclaration, to: FunctionDeclaration): void {
    const body = this.#bodies.get(from);
    if (body !== undefined) {
      this.#bodies.delete(from);
      this.#bodies.set(to, body);
      this.#undoneBy(() => {
        this.#bodies.delete(to);
        this.#bodies.set(from, body);
      });
    }
  }

  /** Opens an attempt: what `settle` takes to close it. */
  mark(): number {
    this.#attempts += 1;
    return this.#undoing.length;
  }

  /** Closes the attempt `mark` opened, taking back every record made since unless it is `kept`. */
  settle(mark: number, kept: boolean): void {
    this.#attempts -= 1;
    while (!kept && this.#undoing.length > mark) {
      this.#undoing.pop()?.();
    }
    if (this.#attempts === 0) {
      this.#undoing.length = 0;
    }
  }

  #undoneBy(undo: () => void): void {
    if (this.#attempts > 0) {
      this.#undoing.push(undo);
    }
  }

  /**
   * The span `node` covers with the body recorded for it: a local function's, header and body, in
   * one segment; any other node's own.
   */
  wholeSpanOf(node: SyntaxNode): AnchoredSpan {
    return node.kind === 'FunctionDeclaration'
      ? nestedFunctionSpan(node, this.#bodies.get(node))
      : node.span;
  }
}
