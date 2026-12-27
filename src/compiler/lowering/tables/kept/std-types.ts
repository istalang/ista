/**
 * Whether a type names only the std's declarations (`namesOnlyStd`): then its table key, the
 * checker's durable key of it (checker/rules/durable-keys/), means one type in every program over
 * the same std, so an entry the std lowers once serves each (std-lowering.ts). Read off the walk
 * table keys are spelled by (named-modules.ts), each identity checked as it is spelled; an `any` type's variants and
 * a trait object are a program's own.
 */

import { memo } from '../../../../foundation/structures/memo/index.ts';
import type { Type } from '../../../checker/types/type/index.ts';
import type { LoweringChecker } from '../../declared-types.ts';
import type { EntryKeys } from '../instances/entry-keys.ts';
import { modulesNamed, modulesSpelled } from './named-modules.ts';

/**
 * Whether `type` names only declarations the std's modules make, and no `any` type, whose variants
 * are a program's own: then its table key means one type in every program over the same std.
 */
export function namesOnlyStd(checker: LoweringChecker, type: Type): boolean {
  const byKey = memo(onlyStdByProgram, checker, () => new Map<string, boolean>());
  return memo(byKey, checker.typeKeys.typeKey(type), () => {
    let onlyStd = true;
    modulesNamed(checker, type, (module) => {
      onlyStd &&= module !== 'trait' && checker.isStd(module);
    });
    return onlyStd;
  });
}

/**
 * Whether the key `spell` spells with an entry's keys names only the std's declarations and types
 * (`namesOnlyStd`), and nodes only in its modules.
 */
export function spellsOnlyStd(
  checker: LoweringChecker,
  spell: (keys: EntryKeys) => string,
): boolean {
  let onlyStd = true;
  modulesSpelled(
    checker,
    spell,
    (module) => {
      onlyStd &&= module !== 'trait' && checker.isStd(module);
    },
    (type) => {
      onlyStd &&= namesOnlyStd(checker, type);
    },
  );
  return onlyStd;
}

const onlyStdByProgram = new WeakMap<LoweringChecker, Map<string, boolean>>();
