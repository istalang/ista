/**
 * `@CompileTime` on a function (§5.5): what the build could not know where the function is
 * declared, refused there. It changes nothing but where a mistake is reported: a function the
 * build runs while it computes a type (§4.6) may reach that very type, which is the cycle error at
 * the use, far from the code at fault; a function carrying the annotation is held to code whose
 * whole reach is known at its declaration, so it can never be a link of such a cycle but through
 * what its caller hands it.
 *
 * - No name in it, its signature's or its body's, names an alias computed by a call, or a declared
 *   type holding one at any depth of what its declaration writes: a type's layout is read to check
 *   the code, and reading it would run the computing function.
 * - Every call its code resolves is of a function carrying it, of a native, which has no code, or
 *   of a local function or lambda of its own, judged with it: written calls, the language's for a
 *   construct with no call written, a function named as a value, which a closure calls later, a
 *   witness it passes a generic callee, which that callee calls for it, and the defaults a struct
 *   or variant it builds leaves fields to, whose code runs where it is built.
 * - It reads no constant whose type holds a function: what that function calls isn't known here.
 *
 * A call through a function-typed parameter, an `any` or a type parameter's witness is whatever
 * its caller gave, so nothing here judges it; a cycle through one stays the cycle error.
 *
 * Rejected: judging by reach, every function a `@CompileTime` one reaches at any depth. The
 * annotation is a statement about one declaration, checked by reading that declaration and the
 * heads of what it calls, so an edit to a callee's body never moves the error.
 */

import { encloses } from '../../../../foundation/text/span.ts';
import type { Entity } from '../../../binder/entities/index.ts';
import { localFunctionOf } from '../../../binder/entities/variables.ts';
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
import type { MadeCall } from '../../surface/calls/call-walks.ts';
import { allWitnessCalls, type ResolvedCall } from '../../surface/calls/resolved-call.ts';
import { heldTypes } from '../../types/properties/value-walk.ts';
import { typeText } from '../../types/text/type-text.ts';
import { isComputedAlias } from '../../types/type/computed/computed-aliases.ts';
import { declaredOutsideBodies } from '../../types/written/names/declared-values.ts';

type TypeEntity = Extract<Entity, { readonly kind: 'type' }>;

/** A `@CompileTime` function being judged: its name, its module and the nodes it writes. */
interface Judged {
  readonly checker: CheckerContext;
  readonly module: ModuleId;
  readonly name: string;
  readonly own: ReadonlySet<unknown>;
  /** The structs and variants whose defaults were judged, each once. */
  readonly built: Set<FunctionDeclaration>;
}

/**
 * Reports what each function carrying `@CompileTime` under `declaration`, of `module`, does that
 * the rule refuses: the declaration itself, a function's, and the local functions its code, a
 * constant's initializer or a field's default declares, whose calls `bodies` hold with its own.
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
      node.kind === 'FunctionDeclaration' &&
      checker.annotations.carries(node as FunctionDeclaration, 'compileTime'),
  );
  if (marked.length === 0) {
    return;
  }
  const made = bodies.flatMap((body) => body?.madeCalls() ?? []);
  for (const each of marked) {
    const name = declaredFunctionName(each);
    const own = new Set<unknown>(nodesUnder(tree, each));
    for (const node of own as ReadonlySet<SyntaxNode>) {
      if (node.kind === 'Identifier') {
        checkName(checker, module, name, node as Identifier);
      }
    }
    const judged: Judged = { checker, module, name, own, built: new Set() };
    // Its own are the calls made where it is written, a parameter's default's among them, and the
    // language's for a construct of it, made at a node standing for the one written.
    // A function's own span leaves its body out: its extent is all it writes.
    const whole = extentIn(tree, each);
    const within = ({ site }: MadeCall) => encloses(whole, spanIn(tree, site.span));
    for (const call of made.filter(within)) {
      judgeCall(judged, call.call, call.site, howMade(call));
    }
  }
}

/** Reports `call`, which `judged` makes at `site` in the way `how` says, if the rule refuses it. */
function judgeCall(judged: Judged, call: ResolvedCall, site: NodeOf<string>, how: string): void {
  // A witness it passes is a call it resolves here, which its callee makes for it.
  for (const witness of allWitnessCalls(call.witnesses)) {
    judgeCall(judged, witness, site, 'passes as a witness');
  }
  if (call.kind !== 'function' || judged.own.has(call.function)) {
    return;
  }
  const { checker, module, name } = judged;
  const callee = call.function;
  if (isFieldsFunction(callee)) {
    judgeDefaults(judged, callee, site);
  } else if (!(callee.isExtern || checker.annotations.carries(callee, 'compileTime'))) {
    checker.report(
      module,
      checkerDiagnostics.compileTimeCalls(site.span, name, declaredFunctionName(callee), how),
    );
  }
}

/**
 * What builds a struct or a variant, `built`, has no code but its fields' defaults, run where it
 * is built: theirs are judged as `judged`'s own, at the node building it, each built type once.
 */
function judgeDefaults(judged: Judged, built: FunctionDeclaration, site: NodeOf<string>): void {
  if (!judged.built.has(built)) {
    judged.built.add(built);
    for (const made of judged.checker.defaultsOf(built)?.madeCalls() ?? []) {
      judgeCall(judged, made.call, site, howMade(made));
    }
  }
}

/** How a diagnostic says `made` reaches its function. */
function howMade(made: MadeCall): string {
  return made.kind === 'value' ? 'names as a value' : 'calls';
}

/** Reports `node`, a name `name`'s declaration writes, naming what the rule refuses. */
function checkName(
  checker: CheckerContext,
  module: ModuleId,
  name: string,
  node: Identifier,
): void {
  const entity = checker.bindings.entityOf(module, node);
  if (entity?.kind === 'type') {
    const computed = computedHeldBy(checker, entity);
    if (computed !== undefined) {
      checker.report(
        module,
        checkerDiagnostics.compileTimeNames(
          node.span,
          name,
          node.text,
          computed === entity ? undefined : computed.declaration.name.text,
        ),
      );
    }
  } else if (entity?.kind === 'variable' && localFunctionOf(entity) === undefined) {
    const type = declaredOutsideBodies(checker, entity);
    if (type !== undefined && heldTypes(checker, type).some((held) => held.kind === 'function')) {
      checker.report(
        module,
        checkerDiagnostics.compileTimeReads(node.span, name, node.text, typeText(type)),
      );
    }
  }
}

/**
 * The alias computed by a call that `entity` is, or that the declaration of the type it names
 * writes at any depth, through the declared types it names in turn; undefined for a type naming
 * none. A declaration is read once, so types naming each other end.
 */
function computedHeldBy(
  checker: Pick<CheckerContext, 'bindings' | 'inputs'>,
  entity: TypeEntity,
): (TypeEntity & { readonly declaration: { readonly name: Identifier } }) | undefined {
  const seen = new Set<unknown>([entity.declaration]);
  for (let pending = [entity], next = pending.pop(); next !== undefined; next = pending.pop()) {
    const { declaration, module } = next;
    if (declaration.kind === 'TypeAliasDeclaration' && isComputedAlias(declaration)) {
      return { ...next, declaration };
    }
    // A type parameter writes its bounds where it is declared, which its declaration's reader reads.
    const written =
      declaration.kind === 'TypeBinder'
        ? []
        : nodesUnder(checker.inputs.treeOf(module), declaration);
    for (const node of written) {
      const named =
        node.kind === 'Identifier'
          ? checker.bindings.entityOf(module, node as Identifier)
          : undefined;
      if (named?.kind === 'type' && !seen.has(named.declaration)) {
        seen.add(named.declaration);
        pending.push(named);
      }
    }
  }
  return undefined;
}
