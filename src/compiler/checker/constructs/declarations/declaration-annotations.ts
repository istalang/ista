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

import type { ModuleId } from '../../../program/module-ids.ts';
import { isGenericDeclaration } from '../../../syntax/declarations/binders.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import type { Declaration } from '../../../syntax/declarations/index.ts';
import { isStatementKind } from '../../../syntax/statements/index.ts';
import type { SyntaxNode } from '../../../syntax/tree/index.ts';
import { nodesUnder } from '../../../syntax/tree/traversal.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import { checkHoldsAlive } from '../../rules/lifetimes/type-facts/externs.ts';
import { checkSuite } from '../../rules/testing/index.ts';
import {
  type AnnotationPlace,
  constantPlace,
  declarationPlace,
  statementPlace,
} from '../../surface/declared/annotations/checked-annotation.ts';

/** What a function's annotations claim of it: what it holds alive, that it is a suite. */
function checkClaims(checker: CheckerContext, module: ModuleId, node: FunctionDeclaration): void {
  checkHoldsAlive(checker, node);
  if (checker.annotations.suiteTitleOf(module, node) !== undefined) {
    checkSuite(checker, module, node);
  }
}

/** Where a top-level item stands: every kind of declaration has a place. */
function itemPlace(item: Declaration): AnnotationPlace {
  if (isGenericDeclaration(item)) {
    return declarationPlace(item);
  }
  switch (item.kind) {
    case 'ImportDeclaration':
      return { kind: 'other', description: 'an import' };
    case 'ExportDeclaration':
      return { kind: 'other', description: 'a re-export' };
    case 'ExternConstantDeclaration':
    case 'ContextConstantDeclaration':
    case 'VariableDeclaration':
      return constantPlace(item);
    default:
      return item satisfies never;
  }
}

/**
 * Where a node under an item stands: a member none may stand on, a function or a statement of a
 * body. Undefined for a field, whose annotations are checked with its declared type (`checkFields`).
 */
function placeUnder(node: SyntaxNode): AnnotationPlace | undefined {
  switch (node.kind) {
    case 'AssociatedType':
    case 'RequiredAssociatedType':
      return { kind: 'other', description: 'an associated type' };
    case 'Variant':
      return { kind: 'other', description: 'an enum variant' };
    default:
      return isStatementKind(node) ? statementPlace(node) : undefined;
  }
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
  for (const node of nodesUnder(checker.inputs.treeOf(module), declaration)) {
    // Asked first: a statement's place reads all it nests, wasted on one carrying nothing.
    if ('annotations' in node && node.annotations !== undefined) {
      const place = node === declaration ? itemPlace(declaration) : placeUnder(node);
      if (place !== undefined) {
        checker.annotations.check(module, node, place);
      }
    }
  }
  const members = declaration.kind === 'TraitDeclaration' ? declaration.members : [declaration];
  for (const member of members) {
    if (member.kind === 'FunctionDeclaration') {
      checkClaims(checker, module, member);
    }
  }
  checkFieldsOf(checker, declaration);
}

/** The annotations on the fields `declaration` declares, a struct's or its variants'. */
function checkFieldsOf(checker: CheckerContext, declaration: Declaration): void {
  if (declaration.kind === 'StructDeclaration' || declaration.kind === 'SharedStructDeclaration') {
    checker.annotations.checkFields(checker.declaredFieldsOf(declaration));
  } else if (declaration.kind === 'EnumDeclaration') {
    for (const variant of checker.declaredVariantsOf(declaration)) {
      checker.annotations.checkFields(variant.declared);
    }
  }
}
