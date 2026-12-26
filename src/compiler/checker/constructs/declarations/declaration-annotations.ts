/**
 * Each top-level item's own annotations, checked where they stand (§5.5): the half of an item's
 * check that running its code never needs (declarations.ts holds the other), so a value the build
 * computes asks for none of it of the code it reaches (constants/checked-clean.ts), and an
 * annotation whose value runs what it stands on is no cycle.
 *
 * - An item's own are its declaration's, its members' (a field's, a variant's, a trait's
 *   requirement's), and those on the statements of its bodies, a local function's among them. A
 *   body's check asks for none: an annotation's value is run by the build, and what a run lowers
 *   of a body, a lambda's key among it, reads that body checked.
 * - What an annotation claims of its function is checked with it: what it holds alive
 *   (`@HoldsAlive`), that it is a suite (`@Suite`).
 */

import { type Handlers, handlerOf } from '../../../../foundation/structures/kind-table.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import type { NominalDeclaration } from '../../../syntax/declarations/associated-types.ts';
import type { GenericDeclaration } from '../../../syntax/declarations/binders.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import type { Declaration } from '../../../syntax/declarations/index.ts';
import type { DeclaredStruct } from '../../../syntax/declarations/structs.ts';
import type { Annotatable } from '../../../syntax/items.ts';
import { isStatementKind } from '../../../syntax/statements/index.ts';
import type { NodeOf } from '../../../syntax/tree/node.ts';
import { nodesUnder } from '../../../syntax/tree/traversal.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import { checkHoldsAlive } from '../../rules/lifetimes/type-facts/externs.ts';
import { checkSuite } from '../../rules/testing/index.ts';
import {
  constantPlace,
  declarationPlace,
  functionPlace,
  statementPlace,
} from '../../surface/declared/annotations/checked-annotation.ts';

/** A function's annotations, and what they claim of it: what it holds alive, that it is a suite. */
function checkFunctionAnnotations(checker: CheckerContext, node: FunctionDeclaration): void {
  const module = checker.moduleOf(node);
  checker.annotations.check(module, node, functionPlace(node));
  checkHoldsAlive(checker, node);
  if (checker.annotations.suiteTitleOf(module, node) !== undefined) {
    checkSuite(checker, module, node);
  }
}

/** Checks the annotations on a declaration none may stand on, which `description` names. */
function annotatedNowhere(description: string) {
  return (checker: CheckerContext, node: Annotatable & NodeOf<string>, module: ModuleId): void => {
    checker.annotations.check(module, node, { kind: 'other', description });
  };
}

/** A struct's annotations: its declaration's, none on an associated type, and its fields'. */
function checkStructAnnotations(
  checker: CheckerContext,
  node: DeclaredStruct,
  module: ModuleId,
): void {
  checker.annotations.check(module, node, declarationPlace(node));
  checkAssociatedAnnotations(checker, node, module);
  checker.annotations.checkFields(checker.declaredFieldsOf(node));
}

/** An associated type takes no annotation. */
function checkAssociatedAnnotations(
  checker: CheckerContext,
  node: NominalDeclaration,
  module: ModuleId,
): void {
  for (const associated of node.associatedTypes) {
    annotatedNowhere('an associated type')(checker, associated, module);
  }
}

// biome-ignore-start lint/style/useNamingConvention: the keys are the tree's node kinds.
/** Each kind's own annotations, checked where they stand (§5.5): the rest of its check. */
const annotationHandlers: Handlers<CheckerContext, Declaration, [ModuleId], void> = {
  ImportDeclaration: annotatedNowhere('an import'),
  ExportDeclaration: annotatedNowhere('a re-export'),
  ExternStructDeclaration: (checker, node, module) => {
    checker.annotations.check(module, node, declarationPlace(node));
    checkAssociatedAnnotations(checker, node, module);
  },
  TraitDeclaration: (checker, node, module) => {
    checker.annotations.check(module, node, declarationPlace(node));
    for (const member of node.members) {
      if (member.kind === 'FunctionDeclaration') {
        checkFunctionAnnotations(checker, member);
      } else if (member.kind === 'RequiredAssociatedType') {
        annotatedNowhere('an associated type')(checker, member, module);
      }
    }
  },
  ShapeDeclaration: declarationAnnotations,
  TypeAliasDeclaration: declarationAnnotations,
  StructDeclaration: checkStructAnnotations,
  SharedStructDeclaration: checkStructAnnotations,
  EnumDeclaration: (checker, node, module) => {
    checker.annotations.check(module, node, declarationPlace(node));
    checkAssociatedAnnotations(checker, node, module);
    for (const variant of node.variants) {
      if (variant.kind === 'Variant') {
        annotatedNowhere('an enum variant')(checker, variant, module);
      }
    }
    for (const variant of checker.declaredVariantsOf(node)) {
      checker.annotations.checkFields(variant.declared);
    }
  },
  ExternConstantDeclaration: constantAnnotations,
  FunctionDeclaration: (checker, node) => checkFunctionAnnotations(checker, node),
  ContextConstantDeclaration: constantAnnotations,
  VariableDeclaration: constantAnnotations,
};
// biome-ignore-end lint/style/useNamingConvention: the keys are the tree's node kinds.

/** The annotations on a declaration taking type parameters, at the place its kind is. */
function declarationAnnotations(
  checker: CheckerContext,
  node: GenericDeclaration,
  module: ModuleId,
): void {
  checker.annotations.check(module, node, declarationPlace(node));
}

/** The annotations on a constant of any kind. */
function constantAnnotations(
  checker: CheckerContext,
  node: Parameters<typeof constantPlace>[0],
  module: ModuleId,
): void {
  checker.annotations.check(module, node, constantPlace(node));
}

/**
 * Checks the annotations `declaration`, a top-level item of `module`, carries itself: its own, its
 * members', and those on the statements of its bodies, a local function's among them. A body's
 * check asks for none of them: an annotation's value is run by the build, and what a run lowers
 * of a body, a lambda's key among it, reads that body checked.
 */
export function checkDeclarationAnnotations(
  checker: CheckerContext,
  module: ModuleId,
  declaration: Declaration,
): void {
  handlerOf(annotationHandlers, declaration)(checker, declaration, module);
  for (const node of nodesUnder(checker.inputs.treeOf(module), declaration)) {
    if (node !== declaration && isStatementKind(node) && node.annotations !== undefined) {
      checker.annotations.check(module, node, statementPlace(node));
    }
  }
}
