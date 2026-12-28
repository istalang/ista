/**
 * The parts of fresh aggregates still have producers when their aggregates join (§4.2).
 * Collect the lower bounds at corresponding positions before settling any one item. A
 * stored aggregate supplies its concrete parts and has no construction variable to guide.
 *
 * One agreement for whatever a part written in place decides by its siblings: a number's type, and
 * a literal a typed sibling holds at the same position, which stays that literal (`holdsWritten`,
 * by fillings.ts `heldLiterals`). A part is a value its aggregate holds or gives (`holdsValue`): a
 * type argument, a tuple's item, an anonymous struct's field, a function's result, and what one of
 * them holds beside `none` (`wrapOpt("high")`, a `T?`); so the rule has
 * no case per place, a struct literal, a generic call's result, a lambda and a collection each
 * being a construction variable (`constructionVariable`) joined here.
 */

import { eachReachedFrom } from '../../../../../foundation/structures/graphs/reachable.ts';
import { memo } from '../../../../../foundation/structures/memo/index.ts';
import { pairedParts, type TypePair } from '../../fitting/fit/paired-parts.ts';
import { numericEvidence } from '../../fitting/producer.ts';
import { heldBesideNone } from '../../fitting/unwrapped.ts';
import type { OpenKey, Type, Variable } from '../../type/index.ts';
import { baseOf } from '../../type/literals.ts';
import { typeChildren } from '../../type/type-children.ts';
import { isAdvice, type LowerBound } from '../variable-bounds.ts';
import { producesValue, sitedVariable } from '../variables.ts';
import type { SettlingView } from './settle.ts';
import { freshLiteralsIn, holdsWritten, isWritten } from './written-literals.ts';

/** What each guided part's siblings agree on. */
export type Guides = ReadonlyMap<OpenKey, Type>;

/**
 * Joint destinations for the fresh parts of aggregates and branches under the same join.
 */
export function aggregateGuides(parameters: readonly OpenKey[], view: SettlingView): Guides {
  const evidence = new Map<OpenKey, Set<LowerBound>>();
  function collect(key: OpenKey, bounds: readonly LowerBound[]): void {
    const group = evidence.get(key) ?? new Set<LowerBound>();
    for (const bound of bounds) {
      group.add(bound);
    }
    evidence.set(key, group);
  }

  for (const key of parameters) {
    const { lower } = view.boundsOf(key);
    if (lower.length > 1) {
      collectParts(lower, { view, collect }, new Set());
      if (lower.some((bound) => waitsOnSiblings(bound, view))) {
        for (const child of pendingBelow(key, view)) {
          collect(child, lower);
        }
      }
    }
  }
  return destinations(evidence, view);
}

function destinations(
  evidence: ReadonlyMap<OpenKey, ReadonlySet<LowerBound>>,
  view: SettlingView,
): Guides {
  const guides = new Map<OpenKey, Type>();
  for (const [key, bounds] of evidence) {
    const lower = [...bounds];
    const joined = view.join(key, lower, []);
    if (
      joined !== undefined &&
      (lower.some((bound) => needsNumericContext(bound, joined, view)) ||
        holdsWritten(key, lower, freshLiteralsIn({ lower }), view))
    ) {
      guides.set(key, joined);
    }
  }
  return guides;
}

/** Whether `bound` is a value its siblings decide: a number, or a literal written in place. */
function waitsOnSiblings(bound: LowerBound, view: SettlingView): boolean {
  return numericEvidence(bound, view.rules) !== undefined || isWritten(bound);
}

/** Ordinary literal-base joins keep the usual settling policy, including singleton expectations. */
function needsNumericContext(bound: LowerBound, target: Type, view: SettlingView): boolean {
  const source = numericEvidence(bound, view.rules);
  if (source === undefined) {
    return false;
  }
  const base = baseOf(bound.type);
  return !view.fits({ type: base }, target) && view.fits({ type: base, numeric: source }, target);
}

/**
 * The variables below `key` that supplied its pending values, whatever made them: a branch's
 * producers, and a call giving its argument back (`id("high")`).
 */
function pendingBelow(key: OpenKey, view: SettlingView): Generator<OpenKey> {
  const below = (of: OpenKey) =>
    [...view.relatedOf(of).below.keys()].filter(
      (child) =>
        constructionVariable(child) !== undefined &&
        view.boundsOf(child).lower.some((bound) => waitsOnSiblings(bound, view)),
    );
  return eachReachedFrom(below(key), below);
}

/**
 * Expression placeholders include individual tuple elements. Declaration variables are fresh only
 * at core constructors, including named structs, and at a call, whose result is built by it;
 * indented values reach these after desugaring.
 */
export function constructionVariable(key: OpenKey | undefined): Variable | undefined {
  if (key?.kind !== 'Variable') {
    return undefined;
  }
  if (producesValue(key)) {
    return key;
  }
  switch (sitedVariable(key)?.node.kind) {
    case 'ArrayLiteral':
    case 'MapLiteral':
    case 'StructLiteral':
    case 'NewStructLiteral':
    case 'Call':
      return key;
    default:
      return undefined;
  }
}

/** Whether `type` has parts: a value holding others, or a function, which gives its result. */
function isAggregate(type: Type): boolean {
  return (
    type.kind === 'nominal' ||
    type.kind === 'tuple' ||
    type.kind === 'anonymous' ||
    type.kind === 'function'
  );
}

/** A part that is a value its aggregate holds or gives: a function's result, of its positions. */
function holdsValue({ role }: TypePair): boolean {
  return role === 'argument' || role === 'item' || role === 'result';
}

function partVariable(type: Type): Variable | undefined {
  return type.kind === 'variable' ? constructionVariable(type.variable) : undefined;
}

const constructionParts = new WeakMap<Type, boolean>();

/** A stored recursive type can describe infinitely many values. Only the finite parts of
 * an aggregate under construction can supply a variable to guide at a deeper position. */
function containsConstruction(type: Type): boolean {
  if (type.kind === 'variable') {
    return partVariable(type) !== undefined;
  }
  if (type.kind !== 'union' && !isAggregate(type)) {
    return false;
  }
  return memo(constructionParts, type, () => typeChildren(type).some(containsConstruction));
}

interface Gathering {
  readonly view: SettlingView;
  readonly collect: (key: OpenKey, producers: readonly LowerBound[]) => void;
}

/**
 * The same positions of a common head, each a value it holds or gives (`holdsValue`): tuple
 * elements, nominal arguments, anonymous struct fields, a function's result.
 */
function collectParts(
  inputs: readonly LowerBound[],
  gathering: Gathering,
  seen: ReadonlySet<OpenKey>,
): void {
  if (!inputs.some(({ type }) => containsConstruction(type))) {
    return;
  }
  let isUnwrapped = false;
  const held = inputs.flatMap((input) => {
    const type = heldBesideNone(input.type, gathering.view.rules);
    isUnwrapped ||= type !== input.type;
    return type === undefined ? [] : [{ ...input, type }];
  });
  const head = held[0]?.type;
  if (head === undefined || !isAggregate(head)) {
    // What an optional holds beside `none` is a part too: `[wrapOpt("high")]` beside `[maybe()]`.
    // Only where one was unwrapped: the items come back here as they are, and that must end.
    if (isUnwrapped) {
      collectItems(held, gathering, seen);
    }
    return;
  }
  const parts: LowerBound[][] = [];
  for (const input of held) {
    const pairs = pairedParts(head, input.type);
    if (pairs === undefined) {
      return;
    }
    for (const [index, { second }] of pairs.filter(holdsValue).entries()) {
      const group = parts[index] ?? [];
      group.push({ ...input, type: second, fresh: false, numeric: undefined });
      parts[index] = group;
    }
  }
  for (const group of parts) {
    collectItems(group, gathering, seen);
  }
}

function collectItems(
  items: readonly LowerBound[],
  gathering: Gathering,
  seen: ReadonlySet<OpenKey>,
): void {
  const fresh = new Set<OpenKey>();
  const expanded = new Set(seen);
  const producers: LowerBound[] = [];
  for (const item of items) {
    const key = partVariable(item.type);
    if (key === undefined) {
      producers.push(item);
    } else if (seen.has(key)) {
      return;
    } else {
      expanded.add(key);
      const { lower, equal } = gathering.view.boundsOf(key);
      // An equality that only advises decides nothing (settle.ts rule 1): the part is still fresh.
      if (equal !== undefined && !isAdvice(equal)) {
        producers.push({ ...item, type: gathering.view.tentative(equal.type) ?? equal.type });
      } else if (lower.length === 0) {
        return;
      } else {
        fresh.add(key);
        producers.push(...lower);
      }
    }
  }
  collectProducers(producers, fresh, gathering, expanded);
}

/**
 * A scalar position supplies its producers' joint bounds, where one waits on its siblings. An
 * aggregate position shares them recursively.
 */
function collectProducers(
  producers: readonly LowerBound[],
  fresh: ReadonlySet<OpenKey>,
  gathering: Gathering,
  seen: ReadonlySet<OpenKey>,
): void {
  if (producers.some((bound) => waitsOnSiblings(bound, gathering.view))) {
    // A part given by a branching value is settled from its branches, each a variable below it.
    for (const key of fresh) {
      gathering.collect(key, producers);
      for (const child of pendingBelow(key, gathering.view)) {
        gathering.collect(child, producers);
      }
    }
  } else {
    collectParts(producers, gathering, seen);
  }
}
