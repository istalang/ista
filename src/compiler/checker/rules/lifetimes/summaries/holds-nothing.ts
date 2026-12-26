/**
 * A handle that holds nothing (`@Holds<()>`, §5.5: a `WeakRef`, an `Instance`), as a native's
 * summary reads it off its declaration: no part of what it gives is read through one, and a new one
 * reaches none of what made it. Read otherwise, every `deref` made its handle hold whatever else
 * its caller was given, and `WeakRef(key)` was a second holder of `key`.
 */

import type { CheckerContext } from '../../../contexts/context.ts';
import type { Type } from '../../../types/type/index.ts';

/** Whether a value of `type` holds nothing, by its `@Holds<()>`. */
export function holdsNothing(checker: Pick<CheckerContext, 'externHeldOf'>, type: Type): boolean {
  return type.kind === 'nominal' && checker.externHeldOf(type).length === 0;
}
