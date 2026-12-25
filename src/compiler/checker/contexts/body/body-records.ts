/**
 * What checking one body records of its nodes: one table per record, read and written directly by
 * the constructs checking them (`BodyContext.records`), each kept per pass of a field loop
 * (../passes/passes.ts), so the body reads as each pass checked it, and the passes nested in it the
 * same way. A table whose records hold types says how they are written again once the body's locals
 * settle (record-settling.ts). The facts a CheckedBody answers are read from these tables
 * (wiring/body/facts/body-facts.ts), so a checked body holds its records and nothing of the checker
 * that made them.
 *
 * - A record is plain data, so it is a table here; a unit beside a construct's rules is for
 *   behaviour over its records (what a test joins, which local functions are read as values), never
 *   a setter and a getter around one table.
 * - A fact every pass shares is a plain set or map: whether a `let` lives in a cell, how a
 *   parameter takes its argument.
 * - A record holding a type its scope settles later is written through `Keep`, never `set`.
 */

import type { Entity } from '../../../binder/entities/index.ts';
import type { Index, MemberAccess } from '../../../syntax/expressions/access/index.ts';
import type { Call } from '../../../syntax/expressions/calls/index.ts';
import type {
  ArrayLiteral,
  FieldLoopHeader,
  MapLiteral,
} from '../../../syntax/expressions/collections.ts';
import type { Propagate } from '../../../syntax/expressions/control/index.ts';
import type { Expression } from '../../../syntax/expressions/index.ts';
import type { StringLiteral } from '../../../syntax/expressions/literals/literals.ts';
import type { FieldsLiteral } from '../../../syntax/expressions/structs/index.ts';
import type { Pattern, PatternPart } from '../../../syntax/patterns/index.ts';
import type { Assignment, Break, Continue } from '../../../syntax/statements/index.ts';
import type { Loop } from '../../../syntax/statements/loops.ts';
import type { Identifier, NodeOf } from '../../../syntax/tree/node.ts';
import type {
  ChainLink,
  ContextProvisions,
  FieldGiver,
  FieldSource,
  WrittenType,
} from '../../surface/body/checked-body.ts';
import type { AssignedPart, RecordedFit, ValueSite } from '../../surface/body/checked-fit.ts';
import type { CheckedFunction, NestedFunction } from '../../surface/body/checked-function.ts';
import type {
  CollectionForm,
  Iteration,
  IterationForm,
} from '../../surface/body/checked-iteration.ts';
import { type DecidedNode, type Decision, mappedDecision } from '../../surface/body/decisions.ts';
import { mappedPropagation, type Propagation } from '../../surface/body/propagation.ts';
import type { CoreExpression } from '../../surface/body/sugars.ts';
import type { FunctionNaming, ImplicitRole, ResolvedSite } from '../../surface/calls/call-sites.ts';
import type { ValueCallMade } from '../../surface/calls/call-walks.ts';
import type { CallCandidate, ResolvedCall } from '../../surface/calls/resolved-call.ts';
import type { FieldRead, FieldReading } from '../../surface/fields/checked-field.ts';
import type {
  CheckedPattern,
  FieldsPattern,
  TargetBinding,
  TargetOwner,
} from '../../surface/patterns/checked-pattern.ts';
import type { Passing } from '../../types/type/functions/passing.ts';
import type { FieldMember, Type } from '../../types/type/index.ts';
import type { FieldPassType, Pass, Passes } from '../passes/passes.ts';

/**
 * An element an assignment ends at (§10.2), as typing its target found it, which checking its place
 * and its value read rather than decide again: the index or the member naming it, its container and
 * key, the types its container's `op_setIndex` functions take a value as, one for each telling them
 * apart, and whether any takes the container by `&`.
 */
export interface EndElement {
  readonly node: Index | MemberAccess;
  readonly container: Type;
  readonly key: Type;
  /** The key as written, but where a compound assignment read it, which fitted it for both. */
  readonly keyNode: Expression | undefined;
  readonly types: readonly Type[];
  readonly byReference: boolean;
}

/**
 * Keeps in `table` what `record` makes of `type` for `key`, and makes it again once the scope
 * holding `type` solves it (`BodyContext.keep`).
 */
export type Keep = <K, V>(
  table: { readonly set: (key: K, value: V) => void },
  key: K,
  type: Type,
  record: (solved: Type) => V,
) => void;

/** What a body records of its values: their types, what they fit, the names and types written. */
function valueRecords(passes: Passes) {
  return {
    /** Every expression's type; and what each value site is expected to be. */
    types: passes.table<Expression, Type>((type, by) => by.type(type)),
    expected: passes.table<ValueSite, Type>((type, by) => by.type(type)),
    /** The type each written type, or expression naming one where no value is read, denotes. */
    writtenTypes: passes.table<WrittenType, Type>((type, by) => by.type(type)),
    lookedUpOn: passes.table<MemberAccess, Type>((type, by) => by.type(type)),
    givenFields: passes.table<FieldGiver, FieldMember>((field, by) => by.field(field)),
    keyFields: passes.table<StringLiteral, readonly FieldMember[]>((fields, by) =>
      fields.map(by.field),
    ),
    chosenEntities: passes.table<Identifier, Entity>(),
    provisions: passes.table<NodeOf<string>, ContextProvisions>(),
    // A fit of a type a local's uses still decide waits for them to settle (`Scopes.fitsLater`),
    // and a field loop's passes are of a subject read settled (`BodyContext.settled`), so neither
    // records one of their variables.
    fits: passes.table<ValueSite, RecordedFit>(),
    /** Each field loop's passes as checked: its key and value, and the pass its records are in. */
    fieldPasses: passes.table<
      FieldLoopHeader,
      readonly (FieldPassType & { readonly pass: Pass })[]
    >(),
  };
}

/** What a body records of the calls it makes, and of which of its code runs. */
function callRecords(passes: Passes) {
  return {
    /** The function each call site calls, and the functions it chose among, in the order considered. */
    calls: passes.table<ResolvedSite, ResolvedCall>((call, by) => by.call(call)),
    candidates: passes.table<ResolvedSite, readonly CallCandidate[]>(),
    /** The function each naming of one as a value names (§6.4), which calls nothing where it stands. */
    functionValues: passes.table<FunctionNaming, ResolvedCall>((call, by) => by.call(call)),
    /** The element each assignment ends at, by the step of its place naming it. */
    ends: passes.table<EndElement['node'], EndElement>(),
    /** The calls the language makes at a construct, by role (resolution/applying/implicit.ts). */
    implicit: passes.table<NodeOf<string>, ReadonlyMap<ImplicitRole, ResolvedCall>>(
      (calls, by) => new Map([...calls].map(([role, call]) => [role, by.call(call)] as const)),
    ),
    /** The calls of function values (constructs/expressions/calls/value-calls.ts). */
    valueCalls: passes.table<Call, ValueCallMade>(),
    /** What checking decides of which code runs (rules/flow/flow-decisions.ts). */
    propagations: passes.table<Propagate, Propagation>((propagation, by) =>
      mappedPropagation(propagation, by.type),
    ),
    /** The operands an operation runs before one with no value stops it (§4.1). */
    stops: passes.table<Expression | Assignment, readonly Expression[]>(),
    decisions: passes.table<DecidedNode, Decision>((decision, by) =>
      mappedDecision(decision, by.type),
    ),
  };
}

/** What a body records of its constructs, each as the module checking it says. */
function constructRecords(passes: Passes) {
  return {
    /** What each collection literal builds; none recorded reads as the literal's own kind. */
    collectionForms: passes.table<ArrayLiteral | MapLiteral, CollectionForm>(),
    /** How each iteration runs; none for one not checked to run, its value having none. */
    iterations: passes.table<Iteration, IterationForm>((form, by) => by.iteration(form)),
    /** Each pattern's tests and bindings, what each pattern and part was matched against, its fields. */
    patterns: passes.table<Pattern, CheckedPattern>((checked, by) => by.pattern(checked)),
    matchedTypes: passes.table<Pattern | PatternPart, Type>((type, by) => by.type(type)),
    patternFields: passes.table<FieldsPattern, readonly FieldMember[]>((fields, by) =>
      fields.map(by.field),
    ),
    /** How each field read reaches its field, which a place reaching it asks again. */
    fieldReads: passes.table<FieldReading, FieldRead>((read, by) => by.fieldRead(read)),
    /** Each link of an optional chain (constructs/expressions/access/optionals.ts). */
    chains: passes.table<Expression, ChainLink>((link, by) => by.chain(link)),
    /** The core tree each sugar was checked as (constructs/desugaring/). */
    cores: passes.table<NodeOf<string>, CoreExpression>(),
    /** Where each struct literal's fields get their values (§5.2), and the fields it builds. */
    literalSources: passes.table<FieldsLiteral, readonly FieldSource[]>(),
    literalFields: passes.table<FieldsLiteral, readonly FieldMember[]>((fields, by) =>
      fields.map(by.field),
    ),
  };
}

/** What a body records of its variables and the functions it nests. */
function variableRecords(passes: Passes) {
  return {
    /** Each variable's type by its declaring name, each declaration's bindings, each assignment's parts. */
    declaredTypes: passes.table<Identifier, Type>((type, by) => by.type(type)),
    targets: passes.table<TargetOwner, readonly TargetBinding[]>((bindings, by) =>
      bindings.map(by.target),
    ),
    assigned: passes.table<Assignment, readonly AssignedPart[]>((parts, by) =>
      parts.map(by.assigned),
    ),
    /** Each nested function as checked (constructs/closures/functions.ts). */
    functions: passes.table<NestedFunction, CheckedFunction>((checked, by) => by.function(checked)),
    /** The loop each exit names, as constructs/statements/loops.ts resolves it, in every pass. */
    exits: new Map<Break | Continue, Loop>(),
    /** The variables living in a cell, whichever pass found it. */
    inCell: new Set<Identifier>(),
    /** How each parameter takes its argument: a `&` or `mut` one its own body may change (§6.1). */
    passings: new Map<Identifier, Passing>(),
  };
}

/** The records of one body (the banner), nothing recorded yet. */
export function bodyRecords(passes: Passes) {
  return {
    ...valueRecords(passes),
    ...callRecords(passes),
    ...constructRecords(passes),
    ...variableRecords(passes),
  };
}

export type BodyRecords = ReturnType<typeof bodyRecords>;

/**
 * The records a construct reads and writes directly. The rest are written by the context alone,
 * whose write does more than `set`: a type is kept as its function handles it (`recordType`,
 * `expectAt`, `recordLookedUpOn`, `fit`), a field's name is checked (`recordField`, `recordKey`),
 * a loop's passes are checked (`fieldPasses`).
 */
export type ConstructRecords = Omit<
  BodyRecords,
  'types' | 'expected' | 'lookedUpOn' | 'givenFields' | 'keyFields' | 'fits' | 'fieldPasses'
>;
