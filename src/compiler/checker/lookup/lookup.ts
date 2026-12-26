/**
 * What tools ask of a checked program (denotation.ts). A query reads what it needs and nothing
 * more: the bodies holding a node and the declarations it names are checked on demand, and a type
 * node's type is read after the item holding it is checked whole, since only checking decides
 * which type nodes denote types. So an answer never depends on what was asked before it.
 */

import type { VariableEntity } from '../../binder/entities/variables.ts';
import type { ModuleId } from '../../program/module-ids.ts';
import type { FunctionDeclaration } from '../../syntax/declarations/functions.ts';
import type { StringLiteral } from '../../syntax/expressions/literals/literals.ts';
import type { SyntaxNode } from '../../syntax/tree/index.ts';
import type { Identifier } from '../../syntax/tree/node.ts';
import type { TypeNode } from '../../syntax/types/index.ts';
import { itemHolding } from '../constructs/declarations/used-code/mistaken-text.ts';
import type { CheckerContext } from '../contexts/context.ts';
import { bodyDeclaring, bodyHolding } from '../contexts/passes/holding-body.ts';
import { signatureOf } from '../resolution/choosing/choice.ts';
import type { Denotation, JoinedBody, LookupQueries } from '../surface/denotation.ts';
import { substituteCondition } from '../types/conditions/condition/index.ts';
import { openUpperBoundOf } from '../types/conditions/reading/open-bounds.ts';
import { noSubstitution, type Substitution } from '../types/parts/substitution.ts';
import { heldTypes } from '../types/properties/value-walk.ts';
import { boundText } from '../types/text/condition-text.ts';
import type { Writing } from '../types/text/naming.ts';
import { typeTextAt } from '../types/text/type-text.ts';
import { knownOf } from '../types/traits/conditions/known.ts';
import { conditionSpelling } from '../types/traits/trait-bounds/spelling.ts';
import type { Type } from '../types/type/index.ts';
import { denotationsOf } from './denotations/index.ts';
import { keyDenotationsOf } from './key-denotations.ts';
import { accessibleMembers } from './members.ts';
import { missingMembers } from './missing-members.ts';
import { namesReadByName } from './names-read-by-name.ts';

export class Lookup implements LookupQueries {
  readonly #checker: CheckerContext;
  readonly accessibleMembersOf: LookupQueries['accessibleMembersOf'];
  readonly missingMembersOf: LookupQueries['missingMembersOf'];

  constructor(checker: CheckerContext) {
    this.#checker = checker;
    this.accessibleMembersOf = accessibleMembers(checker);
    this.missingMembersOf = missingMembers(checker);
  }

  parameterDefaultsOf(declaration: FunctionDeclaration): readonly boolean[] {
    return signatureOf(this.#checker, declaration).parameters.map(({ hasDefault }) => hasDefault);
  }

  denotationsOf(module: ModuleId, name: Identifier): readonly Denotation[] {
    return denotationsOf(this.#itemChecked(module, name), module, name);
  }

  keyDenotationsOf(module: ModuleId, literal: StringLiteral): readonly Denotation[] {
    return keyDenotationsOf(this.#itemChecked(module, literal), module, literal);
  }

  bodyHolding(module: ModuleId, node: SyntaxNode): JoinedBody | undefined {
    return bodyHolding(this.#checker, module, node);
  }

  typeOfNode(module: ModuleId, node: TypeNode): Type | undefined {
    return (
      this.bodyHolding(module, node)?.writtenTypeOf(node) ??
      this.#itemChecked(module, node).resolvedTypeOf(node)
    );
  }

  boundTextOf(
    type: Type,
    substitution: Substitution = noSubstitution,
    writing?: Writing,
  ): string | undefined {
    if (type.kind !== 'parameter' && type.kind !== 'associated') {
      return undefined;
    }
    const checker = this.#checker;
    return boundText(
      typeTextAt('type', type, writing),
      substituteCondition(knownOf(checker, type), substitution, checker.typeRules),
      { ...conditionSpelling(checker, type), writing },
    );
  }

  openUpperBoundOf(type: Type): Type | undefined {
    return openUpperBoundOf(type, this.#checker.typeRules);
  }

  namesReadByName(module: ModuleId): ReadonlySet<string> {
    return namesReadByName(this.#checker, module, (node) => this.typeOfNode(module, node));
  }

  holdsShared(type: Type): boolean {
    const checker = this.#checker;
    return heldTypes(checker, type).some((held) => checker.sharedValueOf(held) !== undefined);
  }

  isChangeable(variable: VariableEntity): boolean {
    const module = this.#checker.bindings.moduleOf(variable);
    const body = module === undefined ? undefined : bodyDeclaring(this.#checker, module, variable);
    return body?.isChangeable(variable) ?? false;
  }

  /** The checker, with the item of `module` holding `node` checked whole. */
  #itemChecked(module: ModuleId, node: SyntaxNode): CheckerContext {
    const item = itemHolding(this.#checker, module, node);
    if (item !== undefined) {
      this.#checker.checkItem(module, item);
    }
    return this.#checker;
  }
}
