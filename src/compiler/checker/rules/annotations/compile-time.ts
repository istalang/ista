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
 *   is refused (5977): an extern carrying `@CompileTime{false}`, or a host's, a function or a
 *   constant, which every build-time run refuses (runtime/run/executions/refused-capabilities.ts). A run refuses where
 *   a native reaches a capability, never by a mark on code, so the annotation saying it stands on
 *   an extern alone (5981): on a function with code it would promise what no run holds it to.
 * - A constant read is its declaration run before the function: a type holding a function is
 *   refused (5980), since what that calls is written nowhere near; any other is judged as code,
 *   its written type and its initializer.
 *
 * A call through a function-typed parameter, on a value of an `any` type or of a requirement of
 * a type parameter is whatever its caller gave, so nothing here judges it.
 *
 * What a piece of code does itself is an entry, and what it reaches a set closed over the code
 * it brings in (`closedSets`): a function's, a constant's, and each default a literal leaves its
 * field to, a node of its own, since two literals of one struct leave different ones. A cycle of
 * calls is closed together, so no answer depends on which function was asked first, and a chain
 * of calls as long as a program writes is no deeper on the stack. A judged function reports its
 * own code's mistakes at their nodes, and what the code it brings in reaches at the node of its
 * own text bringing it in, with the calls from there to the code at fault.
 *
 * Rejected: refusing a callee for lacking the annotation, the rule's first shape. The annotation
 * then spread to everything a function reached, a constant's initializer among it, where it is
 * meant only to move a mistake to the declaration.
 */

import { closedSets } from '../../../../foundation/structures/graphs/closed-sets.ts';
import { memo } from '../../../../foundation/structures/memo/index.ts';
import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import { encloses } from '../../../../foundation/text/span.ts';
import { localFunctionOf, type VariableEntity } from '../../../binder/entities/variables.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import {
  declaredFunctionName,
  isFieldsFunction,
} from '../../../syntax/declarations/field-defaults.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import type { SyntaxNode } from '../../../syntax/tree/index.ts';
import type { Identifier, NodeOf } from '../../../syntax/tree/node.ts';
import { spanIn } from '../../../syntax/tree/positions.ts';
import { extentIn, nodesUnder } from '../../../syntax/tree/traversal.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import { checkerDiagnostics } from '../../diagnostics/index.ts';
import type { CheckedBody } from '../../surface/body/checked-body.ts';
import type { ReachedCall } from '../../surface/calls/call-walks.ts';
import type { FunctionCall } from '../../surface/calls/resolved-call.ts';
import type {
  Brought,
  CompileTimeFacts,
  Facts,
  JudgedCode,
  LeftDefault,
  Offence,
  Reached,
} from '../../surface/declared/annotations/compile-time-facts.ts';
import { isHostExtern } from '../../surface/declared/host-externs.ts';
import { heldTypes } from '../../types/properties/value-walk.ts';
import { typeText } from '../../types/text/type-text.ts';
import { declaredOutsideBodies } from '../../types/written/names/declared-values.ts';
import { namesWritten } from '../../types/written/names/layout-names.ts';
import { codeBodiesOf, constantCodeOf, isTopConstant } from '../flow/function-code.ts';
import { callsRunBy } from '../reach/run-calls.ts';

/** A piece of code: nodes of `module`'s, with the calls running them makes. */
interface Code {
  readonly module: ModuleId;
  readonly roots: readonly SyntaxNode[];
  readonly calls: readonly ReachedCall[];
}

/** What the rule keeps of `checker`'s code, over its entries (the banner). */
export function compileTimeFacts(checker: CheckerContext): CompileTimeFacts {
  const defaults = new WeakMap<FunctionDeclaration, Map<number, LeftDefault>>();
  const own = checker.entries.table({
    name: 'compile-time facts',
    compute: (code: JudgedCode) => factsOf(checker, codeOf(checker, code)),
  });
  const reachedBy = closedSets(checker.entries, {
    name: 'compile-time reach',
    identityOf: (code: JudgedCode) => checker.typeKeys.identityOf(identified(checker, code)),
    own: (code) => own.get(code).refused.map(({ offence }) => ({ offence, through: [] })),
    edgesOf: (code) => own.get(code).brought,
    targetOf: (brought: Brought) => brought.code,
    through: (_code, brought, reached: readonly Reached[]) => reachedThrough(brought, reached),
    keyOf: ({ offence }) => keyOf(offence),
    equal: (first, second) =>
      keyOf(first.offence) === keyOf(second.offence) &&
      first.through.join(' ') === second.through.join(' '),
  });
  return {
    leftDefault: (of, index) =>
      memo(
        memo(defaults, of, () => new Map<number, LeftDefault>()),
        index,
        () => ({ kind: 'LeftDefault', of, index }),
      ),
    reachedBy,
  };
}

/** `reached`, the offences `brought`'s code reaches, as the code bringing it in reaches them. */
function reachedThrough(brought: Brought, reached: readonly Reached[]): readonly Reached[] {
  const { name } = brought;
  return name === undefined
    ? reached
    : reached.map(({ offence, through }) => ({ offence, through: [name, ...through] }));
}

/** What tells one offence from another, whichever calls lead to it. */
function keyOf(offence: Offence): string {
  switch (offence.kind) {
    case 'names':
      return `names ${offence.named}`;
    case 'reaches':
      return `reaches ${offence.reached}`;
    case 'reads':
      return `reads ${offence.constant}`;
    default:
      return offence satisfies never;
  }
}

/** The node numbering `code`: its declaration, or the default's own expression. */
function identified(checker: CheckerContext, code: JudgedCode): object {
  return code.kind === 'LeftDefault' ? defaultOf(checker, code) : code;
}

/** The expression of the default `left` is. */
function defaultOf(_checker: CheckerContext, { of, index }: LeftDefault): SyntaxNode {
  const parameter = of.parameters[index];
  return parameter?.kind === 'Parameter' && parameter.defaultValue !== undefined
    ? parameter.defaultValue
    : unreachable('A default left to is a declared field’s.');
}

/** The code `judged` is: a function's with its defaults, a constant's, or one default's. */
function codeOf(checker: CheckerContext, judged: JudgedCode): Code {
  if (judged.kind === 'LeftDefault') {
    // Its field's type is judged where the type is named: the default alone runs where it is left to.
    const module = checker.moduleOf(judged.of);
    const tree = checker.inputs.treeOf(module);
    const root = defaultOf(checker, judged);
    const extent = extentIn(tree, root);
    const defaults = checker.defaultsOf(judged.of);
    const calls = callsRunBy(checker, defaults === undefined ? [] : [defaults], (site) =>
      encloses(extent, spanIn(tree, site.span)),
    );
    return { module, roots: [root], calls };
  }
  const module = checker.moduleOf(judged);
  if (judged.kind === 'FunctionDeclaration') {
    // An extern has no code: its signature's names alone are judged.
    return { module, roots: [judged], calls: callsRunBy(checker, codeBodiesOf(checker, judged)) };
  }
  // An extern constant has no code either: its written type alone is judged.
  const body = isTopConstant(judged) ? constantCodeOf(checker, judged) : undefined;
  return { module, roots: [judged], calls: callsRunBy(checker, body === undefined ? [] : [body]) };
}

/**
 * Reports `@CompileTime{false}` on a function with code, and what each function carrying
 * `@CompileTime` under `declaration` does that the rule refuses; `bodies` hold their calls.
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
    const facts = factsOf(checker, { module, roots: [each], calls });
    judge({ checker, module, name: declaredFunctionName(each), seen }, facts);
  }
}

/** A `@CompileTime` function being judged. */
interface Judged {
  readonly checker: CheckerContext;
  /** The module declaring it, where every report of it stands. */
  readonly module: ModuleId;
  readonly name: string;
  /** What was reported at a site of its own text, each once. */
  readonly seen: Set<string>;
}

/** Reports what `facts`, `judged`'s own code's, refuse: its own, and what the code it brings in reaches. */
function judge(judged: Judged, facts: Facts): void {
  const { compileTimeFacts: kept } = judged.checker.annotations;
  for (const { at, offence } of facts.refused) {
    report(judged, at, { offence, through: [] });
  }
  for (const brought of facts.brought) {
    for (const reached of reachedThrough(brought, kept.reachedBy(brought.code))) {
      report(judged, brought.at, reached);
    }
  }
}

/** Reports `reached` at `at`, a node of `judged`'s own text, once. */
function report(judged: Judged, at: NodeOf<string>, { offence, through }: Reached): void {
  const { checker, module, name, seen } = judged;
  const { start, end } = spanIn(checker.inputs.treeOf(module), at.span);
  const key = `${start}:${end}:${keyOf(offence)}`;
  if (seen.has(key)) {
    return;
  }
  seen.add(key);
  checker.report(module, diagnosticOf(offence, at, name, through));
}

function diagnosticOf(
  offence: Offence,
  at: NodeOf<string>,
  name: string,
  through: readonly string[],
): Parameters<CheckerContext['report']>[1] {
  const { span } = at;
  switch (offence.kind) {
    case 'names':
      return checkerDiagnostics.compileTimeNames(
        span,
        name,
        through,
        offence.named,
        offence.holding,
      );
    case 'reaches':
      return checkerDiagnostics.compileTimeReaches(
        span,
        name,
        through,
        offence.reached,
        offence.why,
      );
    case 'reads':
      return checkerDiagnostics.compileTimeReads(
        span,
        name,
        through,
        offence.constant,
        offence.type,
      );
    default:
      return offence satisfies never;
  }
}

/** The facts of a piece of code as they are collected. */
interface Collecting {
  readonly checker: CheckerContext;
  readonly code: Code;
  readonly refused: { at: NodeOf<string>; offence: Offence }[];
  readonly brought: Brought[];
}

/** What `code` does itself that the rule refuses, and what it brings in. */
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
      facts.refused.push({ at: name, offence: { kind: 'names', named: name.text, holding } });
    }
  } else if (entity?.kind === 'variable' && localFunctionOf(entity) === undefined) {
    constantFacts(facts, entity, name);
  }
}

/** Adds what `call`, which the code makes at `site`, does or brings in. */
function callFacts(facts: Collecting, call: FunctionCall, site: NodeOf<string>): void {
  const { checker } = facts;
  const callee = call.function;
  const marked = checker.annotations.compileTimeOf(callee);
  if (marked === false || isHostExtern(checker, callee)) {
    const why = marked === false ? 'marked' : 'host';
    const reached = declaredFunctionName(callee);
    facts.refused.push({ at: site, offence: { kind: 'reaches', reached, why } });
  } else if (isFieldsFunction(callee)) {
    facts.brought.push(...defaultsLeft(checker, call, site));
  } else if (!(marked === true || isWrittenIn(facts, callee))) {
    // An extern is judged by its signature's names, and brings no call into a report's path.
    const name = callee.isExtern ? undefined : declaredFunctionName(callee);
    facts.brought.push({ at: site, code: callee, name });
  }
}

/** The defaults `call`, a literal's or a variant's at `site`, leaves its fields to, a node each. */
function defaultsLeft(
  checker: CheckerContext,
  call: FunctionCall,
  site: NodeOf<string>,
): readonly Brought[] {
  const { leftDefault } = checker.annotations.compileTimeFacts;
  const fields = call.function;
  return fields.parameters.flatMap((parameter, index) => {
    const left = call.binding[index]?.kind === 'default' && parameter.kind === 'Parameter';
    return left && parameter.defaultValue !== undefined
      ? [{ at: site, code: leftDefault(fields, index), name: undefined }]
      : [];
  });
}

/** Whether `callee` is written inside the code: a local function, judged with it. */
function isWrittenIn({ checker, code }: Collecting, callee: FunctionDeclaration): boolean {
  if (checker.moduleOf(callee) !== code.module) {
    return false;
  }
  const tree = checker.inputs.treeOf(code.module);
  const extent = extentIn(tree, callee);
  return code.roots.some((root) => root !== callee && encloses(extentIn(tree, root), extent));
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
  if (owner.kind === 'ExternConstantDeclaration' && isHostExtern(checker, owner)) {
    facts.refused.push({ at, offence: { kind: 'reaches', reached: constant, why: 'host' } });
  } else if (heldTypes(checker, type).some((held) => held.kind === 'function')) {
    const offence = { kind: 'reads', constant, type: typeText(type) } as const;
    facts.refused.push({ at, offence });
  } else {
    facts.brought.push({ at, code: owner, name: constant });
  }
}
