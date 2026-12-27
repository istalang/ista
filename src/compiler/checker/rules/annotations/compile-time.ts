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
 * - A call is of a function carrying the annotation, judged where it is declared; of a local
 *   function or lambda of the function's own, judged with it; or of one with no code of its own,
 *   whose signature is judged here as code is: an extern, and what builds a struct or a variant,
 *   with the defaults of the fields the call leaves out, which run where it is built. Any other
 *   is refused (5977).
 * - A constant read is its declaration run before the function: a type holding a function is
 *   refused (5980), since what that calls is written nowhere near; any other is judged as code,
 *   its written type and its initializer.
 *
 * A call through a function-typed parameter, on a value of an `any` type or of a requirement of
 * a type parameter is whatever its caller gave, so nothing here judges it.
 *
 * Rejected: judging by reach, every function a `@CompileTime` one reaches at any depth. The
 * annotation is a statement about one declaration, checked by reading that declaration and the
 * heads of what it calls, so an edit to a callee's body never moves the error.
 */

import { encloses, type Span } from '../../../../foundation/text/span.ts';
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
import { heldTypes } from '../../types/properties/value-walk.ts';
import { typeText } from '../../types/text/type-text.ts';
import { declaredOutsideBodies } from '../../types/written/names/declared-values.ts';
import { namesWritten } from '../../types/written/names/layout-names.ts';
import { constantCodeOf, isTopConstant } from '../flow/function-code.ts';
import { callsRunBy } from '../reach/run-calls.ts';

/** A `@CompileTime` function being judged. */
interface Judged {
  readonly checker: CheckerContext;
  /** The module declaring it, where every report of it stands. */
  readonly module: ModuleId;
  readonly name: string;
  /** The text it covers: a call of a function written inside is of its own code. */
  readonly extent: Span;
  /** What was judged at a site of its own text, each once: a callee, a constant, a report. */
  readonly seen: Set<string>;
}

/**
 * A piece of code the build runs for a judged function: nodes of `module`'s, with the calls
 * running them makes. Its own is reported node by node; any other, a default's or a constant's,
 * at the node of its own bringing that code in (`at`).
 */
interface Code {
  readonly module: ModuleId;
  readonly roots: readonly SyntaxNode[];
  readonly calls: readonly ReachedCall[];
  readonly at?: NodeOf<string>;
}

/**
 * Reports what each function carrying `@CompileTime` under `declaration`, of `module`, does that
 * the rule refuses: the declaration itself, a function's, and the local functions its code, a
 * constant's initializer or a field's default declares, whose calls `bodies` hold with its own.
 * `reported` keeps one report per site for functions written one inside another.
 */
export function checkCompileTime(
  checker: CheckerContext,
  module: ModuleId,
  declaration: SyntaxNode,
  bodies: readonly (CheckedBody | undefined)[],
): void {
  const tree = checker.inputs.treeOf(module);
  const marked = nodesUnder(tree, declaration).filter(
    (node): node is FunctionDeclaration =>
      node.kind === 'FunctionDeclaration' && checker.annotations.carries(node, 'compileTime'),
  );
  if (marked.length === 0) {
    return;
  }
  const calls = callsRunBy(
    checker,
    bodies.filter((body) => body !== undefined),
  );
  const seen = new Set<string>();
  for (const each of marked) {
    // A function's own span leaves its body out: its extent is all it writes.
    const extent = extentIn(tree, each);
    const judged = { checker, module, name: declaredFunctionName(each), extent, seen };
    const own = calls.filter(({ site }) => encloses(extent, spanIn(tree, site.span)));
    judgeCode(judged, { module, roots: [each], calls: own });
  }
}

/** Judges `code`, a piece of what the build runs for `judged`. */
function judgeCode(judged: Judged, code: Code): void {
  const tree = judged.checker.inputs.treeOf(code.module);
  for (const name of namesWritten(tree, code.roots, 'code')) {
    judgeName(judged, code.module, name, code.at ?? name);
  }
  for (const { site, call } of code.calls) {
    if (call.kind === 'function') {
      judgeCall(judged, call, code.at ?? site);
    }
  }
}

/** Judges `name`, which code of `module` run for `judged` writes, reported `at` a node of its own. */
function judgeName(judged: Judged, module: ModuleId, name: Identifier, at: NodeOf<string>): void {
  const { checker } = judged;
  const entity = checker.bindings.entityOf(module, name);
  if (entity?.kind === 'type') {
    const [computed] = checker.computedAliases.namedBy(entity);
    if (computed !== undefined) {
      const through = computed === entity.declaration ? undefined : computed.name.text;
      report(judged, at, name.text, (span) =>
        checkerDiagnostics.compileTimeNames(span, judged.name, name.text, through),
      );
    }
  } else if (entity?.kind === 'variable' && localFunctionOf(entity) === undefined) {
    judgeConstant(judged, entity, at);
  }
}

/** Judges `call`, which code of `judged` makes, reported `at` a node of its own. */
function judgeCall(judged: Judged, call: FunctionCall, at: NodeOf<string>): void {
  const { checker } = judged;
  const callee = call.function;
  const module = checker.moduleOf(callee);
  const written = module === judged.module && isWithin(judged, callee);
  if (written || checker.annotations.carries(callee, 'compileTime') || !once(judged, at, callee)) {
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
    const calls = callsRunBy(checker, defaults === undefined ? [] : [defaults]).filter(({ site }) =>
      extents.some((extent) => encloses(extent, spanIn(tree, site.span))),
    );
    judgeCode(judged, { module, roots: left, calls, at });
  } else if (callee.isExtern) {
    judgeCode(judged, { module, roots: [callee], calls: [], at });
  } else {
    const name = declaredFunctionName(callee);
    report(judged, at, name, (span) =>
      checkerDiagnostics.compileTimeCalls(span, judged.name, name),
    );
  }
}

/** Judges a read of `variable`, where it is a constant a module declares, reported `at`. */
function judgeConstant(judged: Judged, variable: VariableEntity, at: NodeOf<string>): void {
  const { checker } = judged;
  const { owner } = variable;
  const type = declaredOutsideBodies(checker, variable);
  const module = checker.bindings.moduleOf(variable);
  const declares = isTopConstant(owner) || owner.kind === 'ExternConstantDeclaration';
  if (type === undefined || module === undefined || !declares || !once(judged, at, owner)) {
    return;
  }
  if (heldTypes(checker, type).some((held) => held.kind === 'function')) {
    report(judged, at, variable.name.text, (span) =>
      checkerDiagnostics.compileTimeReads(span, judged.name, variable.name.text, typeText(type)),
    );
  } else {
    // An extern constant has no code: its written type alone is judged.
    const body = isTopConstant(owner) ? constantCodeOf(checker, owner) : undefined;
    const calls = callsRunBy(checker, body === undefined ? [] : [body]);
    judgeCode(judged, { module, roots: [owner], calls, at });
  }
}

/** Whether `node`, of `judged`'s module, is written inside it. */
function isWithin(judged: Judged, node: SyntaxNode): boolean {
  const tree = judged.checker.inputs.treeOf(judged.module);
  return encloses(judged.extent, extentIn(tree, node));
}

/** Whether `what` is met `at` this node for the first time, among every function judged with it. */
function once(judged: Judged, at: NodeOf<string>, what: object | string): boolean {
  const { checker, module, seen } = judged;
  const { start, end } = spanIn(checker.inputs.treeOf(module), at.span);
  const subject = typeof what === 'string' ? what : checker.typeKeys.identityOf(what);
  const key = `${start}:${end}:${subject}`;
  if (seen.has(key)) {
    return false;
  }
  seen.add(key);
  return true;
}

/** Reports `diagnostic` about `subject` at `at`, once. */
function report(
  judged: Judged,
  at: NodeOf<string>,
  subject: string,
  diagnostic: (span: NodeOf<string>['span']) => Parameters<CheckerContext['report']>[1],
): void {
  if (once(judged, at, `report ${subject}`)) {
    judged.checker.report(judged.module, diagnostic(at.span));
  }
}
