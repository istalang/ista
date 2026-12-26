/**
 * The module of every declaration a key or a type names (`modulesSpelled`, `modulesNamed`), each
 * asked of the checker as the walk meets it: the one walk both readers of it take.
 *
 * - **Whether only the std decides an entry** (std-types.ts, kept-reuse.ts): every module is the
 *   std's, and no trait is named, an `any` type's variants and a trait object being a program's
 *   own.
 * - **The first thing a logged lowering reads** (`readModulesSpelled`, `readModulesNamed`;
 *   lowering-reads.ts), for the asking alone. An entry is lowered from objects of its checker
 *   handed in from outside, an instance's declaration and its type arguments, and reads results
 *   keyed by them. A later snapshot replaying those reads asks by the same objects, which it may
 *   hold no more: a module edited or gone. What module a declaration is of is an input every
 *   revision answers, with none for a declaration it lacks, so read first, it ends the replay
 *   there, before any result is asked for by a declaration that isn't. The checker's own entries
 *   are guarded so by the lookups their declarations came from; a lowering's came from its caller.
 */

import type { Type } from '../../../checker/types/type/index.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import type { LoweringChecker } from '../../declared-types.ts';
import { type EntryKeys, entryKeysOf } from '../instances/entry-keys.ts';
import { ownerModule } from '../instances/index.ts';

/** Told the module of a declaration named, or that a trait is, whose module, if declared, was asked. */
type EachNamed = (module: ModuleId | 'trait') => void;

/** Tells `each` the module of every declaration `type` names: its nominal types' and its traits'. */
export function modulesNamed(checker: LoweringChecker, type: Type, each: EachNamed): void {
  const qualified = checker.keys.identities;
  checker.typeKeys.keyWith(
    type,
    {
      ...qualified,
      entity: (entity) => {
        each(checker.moduleOf(entity.declaration));
        return qualified.entity(entity);
      },
      trait: (trait) => {
        if (trait.kind === 'TraitDeclaration') {
          checker.moduleOf(trait);
        }
        each('trait');
        return qualified.trait(trait);
      },
    },
    (part) => {
      modulesNamed(checker, part, each);
      return checker.keys.type(part);
    },
  );
}

/**
 * Tells `each` the module of every declaration the key `spell` spells names, of a node it stands in,
 * and, by `ofType`, of each type it names.
 */
export function modulesSpelled(
  checker: LoweringChecker,
  spell: (keys: EntryKeys) => string,
  each: EachNamed,
  ofType: (type: Type) => void = (type) => modulesNamed(checker, type, each),
): void {
  const keys = entryKeysOf(checker);
  spell({
    declaration: (declaration) => {
      each(checker.moduleOf(declaration));
      return keys.declaration(declaration);
    },
    type: (type) => {
      ofType(type);
      return keys.type(type);
    },
    nested: (nested, within) => {
      each(ownerModule(checker, within));
      return keys.nested(nested, within);
    },
    annotation: (annotation, within) => {
      each(ownerModule(checker, within));
      return keys.annotation(annotation, within);
    },
    fieldLoop: (header, within) => {
      each(ownerModule(checker, within));
      return keys.fieldLoop(header, within);
    },
  });
}

const asking: EachNamed = () => undefined;

/** Reads the module of every declaration `type` names (the banner). */
export function readModulesNamed(checker: LoweringChecker, type: Type): void {
  modulesNamed(checker, type, asking);
}

/** Reads the module of every declaration the key `spell` spells names (the banner). */
export function readModulesSpelled(
  checker: LoweringChecker,
  spell: (keys: EntryKeys) => string,
): void {
  modulesSpelled(checker, spell, asking);
}
