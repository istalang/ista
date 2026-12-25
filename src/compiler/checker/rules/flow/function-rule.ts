/**
 * A rule reporting per function (proposal 25B: lends, words, mocks, copies): an entry for each
 * function of a module, so an edit inside one body reports that body anew and leaves the others'
 * reports standing. What a rule finds in one function is all it states.
 */

import type { ModuleId } from '../../../program/module-ids.ts';
import { functionsOf } from '../../../syntax/declarations/field-defaults.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import type { CheckerContext, ModuleItems } from '../../contexts/context.ts';
import type { CheckerDiagnostic } from '../../contexts/diagnostic-about.ts';

/** Reports what a rule finds in the functions of `items`, of `module`. */
export type FunctionRule = (module: ModuleId, items: ModuleItems) => void;

/** The rule whose entries are `name`d, reporting what `found` gives for each function. */
export function functionRule(
  checker: CheckerContext,
  name: string,
  found: (declaration: FunctionDeclaration, module: ModuleId) => Iterable<CheckerDiagnostic>,
): FunctionRule {
  const reports = checker.entries.table({
    name,
    compute: (declaration: FunctionDeclaration, module: ModuleId) => {
      for (const diagnostic of found(declaration, module)) {
        checker.report(module, diagnostic);
      }
    },
  });
  return (module, items) => {
    for (const declaration of functionsOf({ items })) {
      reports.get(declaration, module);
    }
  };
}
