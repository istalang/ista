/**
 * What a piece of code does that `@CompileTime` refuses (§5.5), as the rule judging a function
 * keeps it (rules/annotations/compile-time.ts): what each function's, constant's and default's
 * code does itself, and what it reaches through the code it brings in, closed over that graph
 * once whichever functions ask. It holds nodes and names alone, no checker, so a later check
 * takes an answer over as it is.
 */

import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { ExternConstantDeclaration } from '../../../../syntax/declarations/index.ts';
import type { TopConstant } from '../../../../syntax/items.ts';
import type { NodeOf } from '../../../../syntax/tree/node.ts';

/** A constant a module declares: one with an initializer, or an extern one. */
export type DeclaredConstant = TopConstant | ExternConstantDeclaration;

/** A default a literal or a variant call leaves its field to: the one `index` of `of`'s fields. */
export interface LeftDefault {
  readonly kind: 'LeftDefault';
  readonly of: FunctionDeclaration;
  readonly index: number;
}

/** A piece of code judged: a function's, a constant's, or one default's. */
export type JudgedCode = FunctionDeclaration | DeclaredConstant | LeftDefault;

/** What code does that the rule refuses, whichever node does it. */
export type Offence =
  | { readonly kind: 'names'; readonly named: string; readonly holding: string | undefined }
  | { readonly kind: 'reaches'; readonly reached: string; readonly why: 'marked' | 'host' }
  | { readonly kind: 'reads'; readonly constant: string; readonly type: string };

/** An offence of code some code reaches, with the calls leading from that code to it. */
export interface Reached {
  readonly offence: Offence;
  readonly through: readonly string[];
  /**
   * Whether a constant's initializer lies on the way: code the build runs computing that constant,
   * apart from whatever reads it, so a value reading it leaves the offence to the constant's own.
   */
  readonly ofConstant: boolean;
}

/** Code some code brings in at one of its nodes, judged as its own. */
export interface Brought {
  readonly at: NodeOf<string>;
  readonly code: JudgedCode;
  /** What a report names it by among the calls leading to a mistake; none for code with no name. */
  readonly name: string | undefined;
}

/** What a piece of code does itself that the rule refuses, each at its node, and what it brings in. */
export interface Facts {
  readonly refused: readonly { readonly at: NodeOf<string>; readonly offence: Offence }[];
  readonly brought: readonly Brought[];
}

/** What the rule keeps of `checker`'s code (the banner). */
export interface CompileTimeFacts {
  /** The default `index` of `of`'s fields, the same object each time it is asked. */
  readonly leftDefault: (of: FunctionDeclaration, index: number) => LeftDefault;
  /** Every offence `code` reaches, its own among them, each once. */
  readonly reachedBy: (code: JudgedCode) => readonly Reached[];
}
