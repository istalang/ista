/**
 * The types a body writes (§4.2), resolved where the body is checked. Outside the passes of a loop
 * over a type's keys, a written type is the program's, resolved once; inside them, each pass binds
 * the loop's key (contexts/passes/passes.ts), so a written type is resolved afresh in each pass,
 * from its leaves up, its mistakes reported in the pass, and each node it is built of recorded for
 * the pass (types/written/written.ts), which tools read joined (`CheckedBody.writtenTypeOf`). A
 * type named in an expression, where no value is read, is recorded here too, never as a value's
 * type.
 */

import type { Diagnostic } from '../../../../foundation/diagnostics/diagnostic.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import type { AnchoredSpan } from '../../../syntax/tree/positions.ts';
import type { TypeNode } from '../../../syntax/types/index.ts';
import type { BodyRecords } from '../../contexts/body/body-records.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import type { Passes } from '../../contexts/passes/passes.ts';
import type { Type } from '../../types/type/index.ts';
import { resolveInPass } from '../../types/written/resolve-type.ts';

/** Where a body resolves its written types: its checker and module, and how it reports. */
interface Resolving {
  readonly checker: CheckerContext;
  readonly module: ModuleId;
  readonly report: (diagnostic: Diagnostic<AnchoredSpan>) => void;
}

/** The type `node` denotes in the pass of `passes` being checked (the banner), recorded in `types`. */
export function resolvedWritten(
  resolving: Resolving,
  passes: Passes,
  types: BodyRecords['writtenTypes'],
  node: TypeNode,
): Type {
  const { checker, module } = resolving;
  const { binds } = passes.current;
  // Reported through `resolving`, a body checker, whose `report` reads its own state.
  const report: Resolving['report'] = (diagnostic) => resolving.report(diagnostic);
  const record = (each: TypeNode, denoted: Type) => types.set(each, denoted);
  if (binds.size > 0) {
    return resolveInPass(checker, module, node, { binds, report, record });
  }
  const resolved = checker.resolveType(module, node);
  record(node, resolved);
  return resolved;
}
