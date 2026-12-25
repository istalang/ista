/**
 * What the units of a body do over its records (body-records.ts) for the constructs checking it:
 * behaviour only, a record with none being its table.
 */

import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import type { Call } from '../../../syntax/expressions/calls/index.ts';
import type { Expression } from '../../../syntax/expressions/index.ts';
import type { Identifier } from '../../../syntax/tree/node.ts';
import type { DecidedNode, TestRoutes } from '../../surface/body/decisions.ts';

/** What checking decides of which code of a body runs (rules/flow/flow-decisions.ts). */
export interface DecisionRecord {
  /**
   * Records the value `node` always has, by its operands' types, or, as false, that `node`, a branch
   * or a case, never runs, so it is neither checked nor lowered
   * (constructs/expressions/operators/decided-conditions.ts).
   */
  readonly decide: (node: DecidedNode, value: boolean) => void;
  /**
   * Records the types `node`, a test or the body of the case testing them, learns of what it tests
   * where it holds and where it fails (surface/body/decisions.ts).
   */
  readonly test: (node: DecidedNode, routes: TestRoutes) => void;
  /**
   * Records that `node` learns what `tested`, checked as it, does: the same, or swapped where
   * `negated` (`not`).
   */
  readonly testAs: (node: Expression, tested: Expression, negated: boolean) => void;
  /**
   * Records that `node`, `and` (`all`) or `or` of `sides` checked as conditions, holds learning what
   * each side does where it holds (`and`), or fails learning what each does where it fails (`or`).
   */
  readonly testJoined: (node: Expression, sides: readonly Expression[], all: boolean) => void;
}

/** The calls of function values (constructs/expressions/calls/value-calls.ts, §6.4). */
export interface ValueCallRecord {
  /** Remembers a named local function for its use diagnostics once value calls have settled. */
  readonly readLocal: (name: Identifier, declaration: FunctionDeclaration) => void;
  /** The local functions the body reads as values, by the name reading each, called by none. */
  readonly localValues: () => ReadonlyMap<Identifier, FunctionDeclaration>;
  /** The local function `node` calls by its name; undefined for a call of any other value. */
  readonly localCalled: (node: Call) => FunctionDeclaration | undefined;
}
