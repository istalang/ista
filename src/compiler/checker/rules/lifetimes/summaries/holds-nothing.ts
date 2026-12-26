/**
 * A handle that holds nothing, as a native's summary reads it off its declaration (§5.5): an
 * extern struct whose `@Holds<()>` says so (a `WeakRef`, an `Instance`), or one with no `@Holds`
 * and no type argument, which holds its arguments, none. No part of what a native gives is read
 * through one, and a new one reaches none of what made it. Read otherwise, every `deref` made its
 * handle hold whatever else its caller was given, and `WeakRef(key)` was a second holder of `key`.
 * A struct the program declares is never one: its fields hold what they hold.
 *
 * Here, not beside `externHeldOf`: only the summaries of natives ask.
 */

import type { CheckerContext } from '../../../contexts/context.ts';
import type { Type } from '../../../types/type/index.ts';

/** Whether a value of `type`, an extern struct's, holds nothing (the banner). */
export function holdsNothing(checker: Pick<CheckerContext, 'externHeldOf'>, type: Type): boolean {
  return (
    type.kind === 'nominal' &&
    type.entity.declaration.kind === 'ExternStructDeclaration' &&
    checker.externHeldOf(type).length === 0
  );
}
