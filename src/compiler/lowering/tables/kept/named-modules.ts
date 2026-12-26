/**
 * The module of every declaration a key or a type names, asked of the checker for the asking alone
 * (`readModulesSpelled`, `readModulesNamed`): the first thing a logged lowering reads
 * (lowering-reads.ts). An entry is lowered from objects of its checker handed in from outside, an
 * instance's declaration and its type arguments, and reads results keyed by them. A later snapshot
 * replaying those reads asks by the same objects, which it may hold no more: a module edited or
 * gone. What module a declaration is of is an input every revision answers, with none for a
 * declaration it lacks, so read first, it ends the replay there, before any result is asked for by
 * a declaration that isn't. The checker's own entries are guarded so by the lookups their
 * declarations came from; a lowering's came from its caller.
 */

import type { Type } from '../../../checker/types/type/index.ts';
import type { LoweringChecker } from '../../declared-types.ts';
import { type EntryKeys, entryKeysOf } from '../instances/entry-keys.ts';
import { ownerModule } from '../instances/index.ts';

/** Reads the module of every declaration `type` names: its nominal types' and its traits'. */
export function readModulesNamed(checker: LoweringChecker, type: Type): void {
  const qualified = checker.keys.identities;
  checker.typeKeys.keyWith(
    type,
    {
      ...qualified,
      entity: (entity) => {
        checker.moduleOf(entity.declaration);
        return qualified.entity(entity);
      },
      trait: (trait) => {
        if (trait.kind === 'TraitDeclaration') {
          checker.moduleOf(trait);
        }
        return qualified.trait(trait);
      },
    },
    (part) => {
      readModulesNamed(checker, part);
      return checker.keys.type(part);
    },
  );
}

/** Reads the module of every declaration the key `spell` spells names, its types' among them. */
export function readModulesSpelled(
  checker: LoweringChecker,
  spell: (keys: EntryKeys) => string,
): void {
  const keys = entryKeysOf(checker);
  spell({
    declaration: (declaration) => {
      checker.moduleOf(declaration);
      return keys.declaration(declaration);
    },
    type: (type) => {
      readModulesNamed(checker, type);
      return keys.type(type);
    },
    nested: (nested, within) => {
      ownerModule(checker, within);
      return keys.nested(nested, within);
    },
    annotation: (annotation, within) => {
      ownerModule(checker, within);
      return keys.annotation(annotation, within);
    },
    fieldLoop: (header, within) => {
      ownerModule(checker, within);
      return keys.fieldLoop(header, within);
    },
  });
}
