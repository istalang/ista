/**
 * `@CompileTime` on a function (§5.5): what the build could not know where the function is
 * declared, refused there. It changes nothing but where a mistake is reported: a function the
 * build runs while it computes a type (§4.6) may reach that very type, which is the cycle error at
 * the use, far from the code at fault; a function carrying the annotation is held to code that
 * needs no computed type and runs none but its like, so it is a link of such a cycle only through
 * what its caller hands it.
 *
 * The one question is what the build lays out or runs when it runs the function, answered by
 * what is already known of code: the names it writes (types/written/names/layout-names.ts), the
 * computed aliases a named type's layout names (`computedAliases.namedBy`), and the calls running
 * it makes (../reach/run-calls.ts). Each piece of code is judged alike:
 *
 * - A name of a type whose layout names an alias computed by a call is refused (5976).
 * - A call is looked through. Of a function carrying the annotation, it is judged where that one
 *   is declared, by its head; of a local function or lambda of the code's own, with it; of one
 *   with no code of its own, by its signature, as code is: a std extern, and what builds a struct
 *   or a variant, with the defaults of the fields the call leaves out, which run where it is
 *   built. Any other's code is judged as the function's own, through what it calls in turn, so
 *   the annotation never spreads to what a function calls. Only a function the build never runs
 *   is refused (5977): an extern carrying `@CompileTime{false}`, or a host's, which every
 *   build-time run refuses (runtime/run/executions/refused-capabilities.ts). A run refuses where
 *   a native reaches a capability, never by a mark on code, so the annotation saying it stands on
 *   an extern alone (5981): on a function with code it would promise what no run holds it to.
 * - A constant read is its declaration run before the function: a type holding a function is
 *   refused (5980), since what that calls is written nowhere near; any other is judged as code,
 *   its written type and its initializer.
 *
 * A call through a function-typed parameter, on a value of an `any` type or of a requirement of
 * a type parameter is whatever its caller gave, so nothing here judges it.
 *
 * What a function's or a constant's code does is an entry (`compileTimeFacts`), read once
 * whichever functions reach it, and holding nodes and names alone, no checker: a judged function
 * walks the entries, reporting each mistake at the node of its own text bringing the code in,
 * with the calls from there to the code at fault.
 *
 * Rejected: refusing a callee for lacking the annotation, the rule's first shape. The annotation
 * then spread to everything a function reached, a constant's initializer among it, where it is
 * meant only to move a mistake to the declaration.
 */

import { encloses, type Span } from '../../../../foundation/text/span.ts';
import { localFunctionOf, type VariableEntity } from '../../../binder/entities/variables.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import {
  declaredFunctionName,
  isFieldsFunction,
} from '../../../syntax/declarations/field-defaults.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import type { ExternConstantDeclaration } from '../../../syntax/declarations/index.ts';
import type { TopConstant } from '../../../syntax/items.ts';
import type { SyntaxNode } from '../../../syntax/tree/index.ts';
import type { Identifier, NodeOf } from '../../../syntax/tree/node.ts';
import { spanIn } from '../../../syntax/tree/positions.ts';
import { extentIn, nodesUnder } from '../../../syntax/tree/traversal.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import { checkerDiagnostics } from '../../diagnostics/index.ts';
import type { CheckedBody } from '../../surface/body/checked-body.ts';
import type { ReachedCall } from '../../surface/calls/call-walks.ts';
import type { FunctionCall } from '../../surface/calls/resolved-call.ts';
import { isHostExtern } from '../../surface/declared/host-externs.ts';
import { heldTypes } from '../../types/properties/value-walk.ts';
import { typeText } from '../../types/text/type-text.ts';
import { declaredOutsideBodies } from '../../types/written/names/declared-values.ts';
import { namesWritten } from '../../types/written/names/layout-names.ts';
import { codeBodiesOf, constantCodeOf, isTopConstant } from '../flow/function-code.ts';
import { callsRunBy } from '../reach/run-calls.ts';

/** A constant a module declares: one with an initializer, or an extern one. */
type DeclaredConstant = TopConstant | ExternConstantDeclaration;

/** A mistake of some code, at the node of that code making it. */
type Refused = { readonly at: NodeOf<string> } & (
  | { readonly kind: 'names'; readonly named: string; readonly holding: string | undefined }
  | { readonly kind: 'calls'; readonly callee: string; readonly why: 'marked' | 'host' }
  | { readonly kind: 'reads'; readonly constant: string; readonly type: string }
);

/** Code some code brings in at one of its nodes, judged as its own. */
interface Brought {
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

/** A piece of code: nodes of `module`'s, with the calls running them makes. */
interface Code {
  readonly module: ModuleId;
  readonly roots: readonly SyntaxNode[];
  readonly calls: readonly ReachedCall[];
  /** The text a function written inside is the code's own in; none where no function is. */
  readonly extent?: Span;
}

const none: Facts = { refused: [], brought: [] };

/** The facts of `checker`'s code, over its entries. */
export function compileTimeFacts(checker: CheckerContext): CompileTimeFacts {
  // A function reaching itself has its facts running: it brings nothing more in than it holds.
  const functions = checker.entries.table({
    name: 'compile-time facts of functions',
    compute: (declaration: FunctionDeclaration) => {
      const module = checker.moduleOf(declaration);
      const extent = extentIn(checker.inputs.treeOf(module), declaration);
      const calls = callsRunBy(checker, codeBodiesOf(checker, declaration));
      return factsOf(checker, { module, roots: [declaration], calls, extent });
    },
    cyclic: { standIn: () => none },
  });
  const constants = checker.entries.table({
    name: 'compile-time facts of constants',
    compute: (declaration: DeclaredConstant) => {
      const module = checker.moduleOf(declaration);
      // An extern constant has no code: its written type alone is judged.
      const body = isTopConstant(declaration) ? constantCodeOf(checker, declaration) : undefined;
      const calls = callsRunBy(checker, body === undefined ? [] : [body]);
      return factsOf(checker, { module, roots: [declaration], calls });
    },
    cyclic: { standIn: () => none },
  });
  return { ofFunction: (d) => functions.get(d), ofConstant: (d) => constants.get(d) };
}

/**
 * Reports `@CompileTime{false}` on a function with code, and what each function carrying
 * `@CompileTime` under `declaration`, of `module`, does that the rule refuses: the declaration itself, a function's, and the local functions its code, a
 * constant's initializer or a field's default declares, whose calls `bodies` hold with its own.
 */
export function checkCompileTime(
  checker: CheckerContext,
  module: ModuleId,
  declaration: SyntaxNode,
  bodies: readonly (CheckedBody | undefined)[],
): void {
  const tree = checker.inputs.treeOf(module);
  const annotated = nodesUnder(tree, declaration).flatMap((node) => {
    const runs =
      node.kind === 'FunctionDeclaration' ? checker.annotations.compileTimeOf(node) : undefined;
    return node.kind === 'FunctionDeclaration' && runs !== undefined ? [{ node, runs }] : [];
  });
  for (const { node, runs } of annotated) {
    // Nothing refuses code where a run meets it: only an extern's native does (the banner).
    if (!(runs || node.isExtern)) {
      const name = declaredFunctionName(node);
      checker.report(module, checkerDiagnostics.compileTimeFalseOnCode(node.name.span, name));
    }
  }
  const marked = annotated.flatMap(({ node, runs }) => (runs ? [node] : []));
  if (marked.length === 0) {
    return;
  }
  const checked = bodies.filter((body) => body !== undefined);
  // One report per site for functions written one inside another.
  const seen = new Set<string>();
  for (const each of marked) {
    // A function's own span leaves its body out: its extent is all it writes.
    const extent = extentIn(tree, each);
    const calls = callsRunBy(checker, checked, (site) => encloses(extent, spanIn(tree, site.span)));
    const facts = factsOf(checker, { module, roots: [each], calls, extent });
    judge({ checker, module, name: declaredFunctionName(each), seen }, facts);
  }
}

/** A `@CompileTime` function being judged. */
interface Judged {
  readonly checker: CheckerContext;
  /** The module declaring it, where every report of it stands. */
  readonly module: ModuleId;
  readonly name: string;
  /** What was judged at a site of its own text, each once: code brought in, a report. */
  readonly seen: Set<string>;
}

/**
 * Reports what `facts` refuse of `judged`: its own code's at each node, and code brought in at
 * the node `at` of its own bringing it, reached `through` these calls from there.
 */
function judge(
  judged: Judged,
  facts: Facts,
  at?: NodeOf<string>,
  through: readonly string[] = [],
): void {
  const { checker, name } = judged;
  for (const refused of facts.refused) {
    const site = at ?? refused.at;
    if (once(judged, site, `report ${refused.kind} ${subjectOf(refused)}`)) {
      checker.report(judged.module, diagnosticOf(refused, site, name, through));
    }
  }
  for (const { at: own, code, name: called } of facts.brought) {
    const site = at ?? own;
    const declaration = code.kind === 'defaults' ? code.of : code.declaration;
    if (once(judged, site, `code ${checker.typeKeys.identityOf(declaration)}`)) {
      judge(
        judged,
        factsBrought(checker, code),
        site,
        called === undefined ? through : [...through, called],
      );
    }
  }
}

/** The facts of `code`, which some code brings in. */
function factsBrought(checker: CheckerContext, code: Brought['code']): Facts {
  const { compileTimeFacts: facts } = checker.annotations;
  switch (code.kind) {
    case 'defaults':
      return code.facts;
    case 'function':
      return facts.ofFunction(code.declaration);
    case 'constant':
      return facts.ofConstant(code.declaration);
    default:
      return code satisfies never;
  }
}

function subjectOf(refused: Refused): string {
  switch (refused.kind) {
    case 'names':
      return refused.named;
    case 'calls':
      return refused.callee;
    case 'reads':
      return refused.constant;
    default:
      return refused satisfies never;
  }
}

function diagnosticOf(
  refused: Refused,
  at: NodeOf<string>,
  name: string,
  through: readonly string[],
): Parameters<CheckerContext['report']>[1] {
  switch (refused.kind) {
    case 'names':
      return checkerDiagnostics.compileTimeNames(
        at.span,
        name,
        through,
        refused.named,
        refused.holding,
      );
    case 'calls':
      return checkerDiagnostics.compileTimeCalls(
        at.span,
        name,
        through,
        refused.callee,
        refused.why,
      );
    case 'reads':
      return checkerDiagnostics.compileTimeReads(
        at.span,
        name,
        through,
        refused.constant,
        refused.type,
      );
    default:
      return refused satisfies never;
  }
}

/** The facts of a piece of code as they are collected. */
interface Collecting {
  readonly checker: CheckerContext;
  readonly code: Code;
  readonly refused: Refused[];
  readonly brought: Brought[];
}

/** What `code` does that the rule refuses, and what it brings in. */
function factsOf(checker: CheckerContext, code: Code): Facts {
  const tree = checker.inputs.treeOf(code.module);
  const facts: Collecting = { checker, code, refused: [], brought: [] };
  for (const name of namesWritten(tree, code.roots, 'code')) {
    nameFacts(facts, name);
  }
  for (const { site, call } of code.calls) {
    if (call.kind === 'function') {
      callFacts(facts, call, site);
    }
  }
  return { refused: facts.refused, brought: facts.brought };
}

/** Adds what `name`, which the code writes, does or brings in. */
function nameFacts(facts: Collecting, name: Identifier): void {
  const { checker, code } = facts;
  const entity = checker.bindings.entityOf(code.module, name);
  if (entity?.kind === 'type') {
    const [computed] = checker.computedAliases.namedBy(entity);
    if (computed !== undefined) {
      const holding = computed === entity.declaration ? undefined : computed.name.text;
      facts.refused.push({ kind: 'names', at: name, named: name.text, holding });
    }
  } else if (entity?.kind === 'variable' && localFunctionOf(entity) === undefined) {
    constantFacts(facts, entity, name);
  }
}

/** Adds what `call`, which the code makes at `site`, does or brings in. */
function callFacts(facts: Collecting, call: FunctionCall, site: NodeOf<string>): void {
  const { checker, code } = facts;
  const callee = call.function;
  const module = checker.moduleOf(callee);
  const marked = checker.annotations.compileTimeOf(callee);
  if (marked === false || isHostExtern(checker, callee)) {
    const why = marked === false ? 'marked' : 'host';
    facts.refused.push({ kind: 'calls', at: site, callee: declaredFunctionName(callee), why });
    return;
  }
  const written =
    code.extent !== undefined &&
    module === code.module &&
    encloses(code.extent, extentIn(checker.inputs.treeOf(module), callee));
  if (written || marked === true) {
    return;
  }
  if (isFieldsFunction(callee)) {
    // Its fields' types are judged where the type is named; the defaults the call leaves fields
    // to run where it is made.
    const tree = checker.inputs.treeOf(module);
    const left = callee.parameters.flatMap((parameter, index) =>
      call.binding[index]?.kind === 'default' &&
      parameter.kind === 'Parameter' &&
      parameter.defaultValue !== undefined
        ? [parameter.defaultValue]
        : [],
    );
    const extents = left.map((node) => extentIn(tree, node));
    const defaults = checker.defaultsOf(callee);
    const calls = callsRunBy(checker, defaults === undefined ? [] : [defaults], (each) =>
      extents.some((extent) => encloses(extent, spanIn(tree, each.span))),
    );
    const leftFacts = factsOf(checker, { module, roots: left, calls });
    facts.brought.push({
      at: site,
      code: { kind: 'defaults', of: callee, facts: leftFacts },
      name: undefined,
    });
  } else {
    // An extern has no code: its facts are its signature's. Any other is looked through.
    const name = callee.isExtern ? undefined : declaredFunctionName(callee);
    facts.brought.push({ at: site, code: { kind: 'function', declaration: callee }, name });
  }
}

/** Adds what a read `at` of `variable` does or brings in, where it is a constant a module declares. */
function constantFacts(facts: Collecting, variable: VariableEntity, at: Identifier): void {
  const { checker } = facts;
  const { owner } = variable;
  const type = declaredOutsideBodies(checker, variable);
  if (type === undefined || !(isTopConstant(owner) || owner.kind === 'ExternConstantDeclaration')) {
    return;
  }
  const constant = variable.name.text;
  if (heldTypes(checker, type).some((held) => held.kind === 'function')) {
    facts.refused.push({ kind: 'reads', at, constant, type: typeText(type) });
  } else {
    facts.brought.push({ at, code: { kind: 'constant', declaration: owner }, name: constant });
  }
}

/** Whether `what` is met `at` this node for the first time, among every function judged with it. */
function once(judged: Judged, at: NodeOf<string>, what: string): boolean {
  const { start, end } = spanIn(judged.checker.inputs.treeOf(judged.module), at.span);
  const key = `${start}:${end}:${what}`;
  if (judged.seen.has(key)) {
    return false;
  }
  judged.seen.add(key);
  return true;
}
