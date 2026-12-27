/**
 * What a piece of code does that `@CompileTime` refuses (§5.5), as the rule judging a function
 * keeps it (rules/annotations/compile-time.ts): an entry per function and per constant, read once
 * whichever functions reach it. It holds nodes and names alone, no checker, so a later check takes
 * an entry over as it is; the code another brings in is named by its declaration, and its facts
 * asked of the checker reading it.
 */

import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { ExternConstantDeclaration } from '../../../../syntax/declarations/index.ts';
import type { TopConstant } from '../../../../syntax/items.ts';
import type { NodeOf } from '../../../../syntax/tree/node.ts';

/** A constant a module declares: one with an initializer, or an extern one. */
export type DeclaredConstant = TopConstant | ExternConstantDeclaration;

/** A mistake of some code, at the node of that code making it. */
export type Refused = { readonly at: NodeOf<string> } & (
  | { readonly kind: 'names'; readonly named: string; readonly holding: string | undefined }
  | { readonly kind: 'calls'; readonly callee: string; readonly why: 'marked' | 'host' }
  | { readonly kind: 'reads'; readonly constant: string; readonly type: string }
);

/** Code some code brings in at one of its nodes, judged as its own. */
export interface Brought {
  readonly at: NodeOf<string>;
  /** What is brought in: a function's or a constant's code, an entry each, or code of one call. */
  readonly code:
    | { readonly kind: 'function'; readonly declaration: FunctionDeclaration }
    | { readonly kind: 'constant'; readonly declaration: DeclaredConstant }
    | { readonly kind: 'defaults'; readonly of: FunctionDeclaration; readonly facts: Facts };
  /** What a report names it by among the calls leading to a mistake; none for code with no name. */
  readonly name: string | undefined;
}

/** What a piece of code does that the rule refuses, and the code it brings in. */
export interface Facts {
  readonly refused: readonly Refused[];
  readonly brought: readonly Brought[];
}

/** The facts of each function's and each constant's code, an entry each (the banner). */
export interface CompileTimeFacts {
  readonly ofFunction: (declaration: FunctionDeclaration) => Facts;
  readonly ofConstant: (declaration: DeclaredConstant) => Facts;
}
