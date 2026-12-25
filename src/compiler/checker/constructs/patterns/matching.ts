/**
 * Patterns that may fail to match (§11.3): a `match` case's and an `is`'s. The walk is shared with
 * targets (walk/index.ts), and checks what only these patterns have where it meets it
 * (walk/kinds/); this module declares what they bind and keeps what lowering reads of them.
 */

import type { Pattern } from '../../../syntax/patterns/index.ts';
import type { BodyContext } from '../../contexts/body/body-context.ts';
import { namesBound } from '../../surface/patterns/checked-pattern.ts';
import type { Type } from '../../types/type/index.ts';
import { unfolded } from '../../types/type/recursive-types.ts';
import { type WalkedPattern, walkPattern } from './walk/index.ts';
import { knownAs } from './walk/taking/parts.ts';

/** A pattern's subject: its type, what earlier cases left of it, and its type before narrowing. */
interface CheckedSubject {
  readonly subject: Type;
  readonly remaining?: Type | undefined;
  readonly declared?: Type | undefined;
}

/**
 * `pattern` walked against its subject as `checkPattern` walks it, declaring and recording nothing:
 * what a test built of no written pattern proves, as `==` against a variant with no fields (D16).
 */
export function walkedAgainst(
  context: BodyContext,
  pattern: Pattern,
  { subject, remaining = subject, declared }: CheckedSubject,
): WalkedPattern {
  const whole = knownAs([], unfolded(remaining), unfolded(subject));
  return walkPattern(context, pattern, { part: whole, declared });
}

/**
 * Checks `pattern` against a value of `subject`, declaring the names it binds, which a `match` case
 * binds of what earlier cases left of it (`remaining`, exhaustiveness/remaining.ts), its tests
 * still judged against `subject`; its shape is undefined when it acts as a guard for
 * exhaustiveness. A subject narrowing narrowed is `declared` as its type before (proposal 19),
 * which the type arguments a pattern writes of it are judged against.
 */
export function checkPattern(
  context: BodyContext,
  pattern: Pattern,
  checked: CheckedSubject,
): WalkedPattern {
  const walked = walkedAgainst(context, pattern, checked);
  for (const { name, type } of namesBound(walked)) {
    context.variables.declare(name, type);
  }
  context.records.patterns.set(pattern, walked);
  return walked;
}
