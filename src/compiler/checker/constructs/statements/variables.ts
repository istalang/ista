/**
 * Declaring variables (§7.1, §4.5), and the facts a body keeps about its variables.
 *
 * - A declaration's type is its annotation, which the initializer must fit, or else the
 *   initializer's own type, widened for a `let`, which later values may replace
 *   (types/parts/widening.ts). Its targets take that value apart (constructs/patterns/targets.ts).
 *   What nothing decides of an initializer's type (an empty `[]`, a call no argument decides) is
 *   left open for the local's uses (proposal 21, Rule 3; wiring/body/scopes/open-locals.ts).
 * - So is the type of a `let` initialized from an entry's opaque type (`s.price`, a `S["price"]`;
 *   proposal 22, decision 27): it stays `S["price"]` while only such values reach it, so it can be
 *   written back, and takes the entry's bound once a value of the bound is assigned. As with
 *   proposal 21's, only a `let` of one name, initialized directly, is held open: one a pattern
 *   takes apart keeps the entry's type, as a `const` does.
 * - A `let` that nothing reassigns or changes gets a warning once the whole body has been seen
 *   (§7.1), so the body's VariableScope keeps which ones were, as assignments and places note
 *   them (assignments.ts, resolution/calls/places.ts).
 * - A parameter is declared with its checked signature, so whether it is a reference is known from
 *   one source, its written `&` or the expected function type's (constructs/closures/lambdas.ts).
 * - What lowering needs is recorded: each declaration's bindings, each assignment's parts, and
 *   which variables live in a cell, being passed by `&`, shared with a closure or transient. A
 *   type, a binding and a part are recorded per pass of a field loop (passes.ts); whether a
 *   variable changes or lives in a cell holds for every pass.
 * - A transient (§7.1) is one name, leading its function's body, so every call has it before it
 *   calls anything; the binder keeps its initializer from its function's variables. One never
 *   changed is no `const` in disguise: it still shares the outermost call's value, so it isn't
 *   warned about.
 */

import type { VariableEntity } from '../../../binder/entities/variables.ts';
import { parameterNames } from '../../../syntax/expressions/closures/parameters.ts';
import { targetNames } from '../../../syntax/patterns/readings.ts';
import type { VariableDeclaration } from '../../../syntax/statements/index.ts';
import { leadsFunctionBody } from '../../../syntax/statements/readings.ts';
import { wholeBindingName } from '../../../syntax/statements/targets.ts';
import type { Identifier } from '../../../syntax/tree/node.ts';
import type { NestedParameter } from '../../check.ts';
import type { BodyContext, Variables } from '../../contexts/body/body-context.ts';
import type { ConstructRecords, Keep } from '../../contexts/body/body-records.ts';
import { checkerDiagnostics } from '../../diagnostics/index.ts';
import { openTypeBoundOf } from '../../types/conditions/reading/open-bounds.ts';
import { Inference } from '../../types/inference/infer.ts';
import { widened } from '../../types/parts/widening.ts';
import type { Passing } from '../../types/type/functions/passing.ts';
import { type Type, variableOf, variableType } from '../../types/type/index.ts';
import { errorType } from '../../types/type/primitives.ts';
import { declareTargets } from '../patterns/targets.ts';
import { teachAsRead, teachAssigned, variantsHeldBy } from './assignments.ts';

/**
 * Whether `variable` may change: a `let`, or a parameter taking a reference, by its written `&` or
 * its expected function type's as `passings` holds it. Top-level constants are `const`, so the
 * declaration's own keyword decides for them too.
 */
export function isChangeable(
  passings: ConstructRecords['passings'],
  { name, owner }: VariableEntity,
): boolean {
  switch (owner.kind) {
    case 'Parameter': {
      const passing = passings.get(name);
      return passing?.kind === 'reference' || passing?.mut === true;
    }
    case 'VariableDeclaration':
      return owner.isMutable;
    default:
      return false;
  }
}

/**
 * The variables of one body: what is told of each as it is declared, which were changed, and how
 * parameters pass; their types, bindings and parts are the body's records.
 */
export class VariableScope implements Variables {
  readonly #records: ConstructRecords;
  readonly #changed = new Set<Identifier>();
  /** What is told of each type a name is declared at: what the function declaring it handles. */
  readonly #handles: (type: Type) => void;
  readonly #keep: Keep;

  constructor(records: ConstructRecords, handles: (type: Type) => void, keep: Keep) {
    this.#records = records;
    this.#handles = handles;
    this.#keep = keep;
  }

  declare(name: Identifier, type: Type): void {
    this.#handles(type);
    this.#keep(this.#records.declaredTypes, name, type, (solved) => solved);
  }

  /**
   * Declares a parameter's name, if it has one; its pattern's are declared as targets are, each
   * passed as the parameter is, so a `mut` one's parts change too (§6.1).
   */
  declareParameter(parameter: Pick<NestedParameter, 'node' | 'type' | 'passing'>): void {
    for (const each of parameterNames(parameter.node)) {
      this.#records.passings.set(each, parameter.passing);
    }
    const { name } = parameter.node;
    if (name !== undefined) {
      this.declare(name, parameter.type);
    }
  }

  isReference(variable: VariableEntity): boolean {
    return this.#records.passings.get(variable.name)?.kind === 'reference';
  }

  /** How the parameter `variable` takes its argument; undefined for any other variable. */
  passingOf(variable: VariableEntity): Passing | undefined {
    return this.#records.passings.get(variable.name);
  }

  isChangeable(variable: VariableEntity): boolean {
    return isChangeable(this.#records.passings, variable);
  }

  typeOf(variable: VariableEntity): Type {
    return this.#records.declaredTypes.get(variable.name) ?? errorType;
  }

  noteChanged(variable: VariableEntity): void {
    this.#changed.add(variable.name);
  }

  noteInCell(variable: VariableEntity): void {
    this.#records.inCell.add(variable.name);
  }

  /**
   * §7.1: a `let` never reassigned or changed should be a `const`; a name of one whose other names
   * change, a `const` of its own.
   */
  warnUnchanged(context: BodyContext): void {
    const declared = new Set(this.#records.declaredTypes.entries().map(([name]) => name));
    for (const name of declared) {
      const entity = context.entityOf(name);
      const owner = entity?.kind === 'variable' ? entity.owner : undefined;
      const warned = owner?.kind === 'VariableDeclaration' && owner.isMutable && !owner.isTransient;
      if (warned && !this.#changed.has(name)) {
        const othersChange = owner.targets
          .flatMap(targetNames)
          .some((other) => this.#changed.has(other));
        context.report(checkerDiagnostics.letNeverReassigned(name.span, name.text, othersChange));
      }
    }
  }
}

export function checkVariableDeclaration(context: BodyContext, node: VariableDeclaration): void {
  const declared = node.type === undefined ? undefined : context.resolveType(node.type);
  const initialize = () => initializing(context, node, declared);
  const { held, initial } =
    declared === undefined
      ? context.locals.declaringLocal(node.initializer, initialize)
      : initialize();
  declareTargets(context, node, held);
  const name = wholeBindingName(node);
  if (name !== undefined) {
    const teach = declared === undefined ? teachAsRead : teachAssigned;
    teach(
      context,
      name,
      { type: initial, variants: variantsHeldBy(context, node.initializer) },
      held,
    );
  }
  if (node.isTransient) {
    checkTransient(context, node);
  }
}

/**
 * A declaration provides a context only through its annotation. An inferred constant retains its
 * initializer's literal in the resulting binding, without making that value its own expectation.
 */
export function initializedType(
  context: BodyContext,
  node: VariableDeclaration,
  declared: Type | undefined,
): Type {
  return initializing(context, node, declared).held;
}

/**
 * The type `node` declares its names with, and its initializer's type as read. An un-annotated
 * `let` initialized by a value narrowed where it stands (a name, or a part of one) declares that
 * value's type before narrowing, as C#'s `var` does (proposal 19, Rule 2), so it may later hold
 * what the value might have, fitted to the type declared. A type written is the upper bound of what
 * its names hold, as their declared type.
 */
function initializing(
  context: BodyContext,
  node: VariableDeclaration,
  declared: Type | undefined,
): { readonly held: Type; readonly initial: Type } {
  const { typeRules } = context.checker;
  const initial = context.expect(node.initializer, declared);
  const stored =
    declared === undefined && node.isMutable
      ? context.narrowing.narrowedFrom(node.initializer)
      : undefined;
  if (stored === undefined) {
    const held = declared ?? (node.isMutable ? widened(initial, 'kept', typeRules) : initial);
    const decided =
      declared === undefined && node.isMutable ? decidedByUses(context, node, held) : undefined;
    return { held: decided ?? held, initial };
  }
  const held = widened(stored, 'kept', typeRules);
  context.fit(initial, held, node.initializer);
  return { held, initial };
}

/** §7.1: a transient's place, and its one name, which lives in a cell. */
function checkTransient(context: BodyContext, node: VariableDeclaration): void {
  if (!leadsFunctionBody(context.checker.inputs.holdersOf(context.module, node))) {
    context.report(checkerDiagnostics.transientPlace(node.span));
  }
  const [target, ...rest] = node.targets;
  const [name, ...qualified] = target?.kind === 'NamePattern' ? target.path : [];
  const entity = name === undefined ? undefined : context.entityOf(name);
  if (entity?.kind !== 'variable' || qualified.length > 0 || rest.length > 0) {
    context.report(checkerDiagnostics.transientTarget(node.span));
  } else {
    context.variables.noteInCell(entity);
  }
}

/**
 * The type a `let` of an entry's opaque type holds (decision 27): a variable its uses decide, from
 * below by its initializer's `S["price"]` and every value assigned, so `p = p + 1` makes it the
 * bound's `Int` and a swap keeps `S["a"]`, a choice made before they decide it reading it as the
 * bound; undefined for any other type, which a `let` holds as it
 * is, a type parameter never widening.
 */
function decidedByUses(
  context: BodyContext,
  node: VariableDeclaration,
  held: Type,
): Type | undefined {
  if (held.kind !== 'field') {
    return undefined;
  }
  const placeholder = variableOf({ of: 'expression', node: node.initializer });
  const inference = new Inference([placeholder], context.checker.fitting, undefined, {
    site: { kind: 'at', node: node.initializer },
  });
  const type = inference.open(variableType(placeholder));
  inference.matchArgument(type, { type: held });
  const bound = openTypeBoundOf(held, context.checker.typeRules);
  return context.locals.openLocal(node.initializer, inference, [placeholder], bound)
    ? type
    : undefined;
}
