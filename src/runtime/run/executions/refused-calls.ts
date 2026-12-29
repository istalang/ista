/**
 * Calls a build-time run refuses (§5.1): a build's side run, which the checker runs while it
 * computes a constant, an annotation or a type, calls no function carrying `@NotCompileTime`
 * (§5.5) and no extern of a host, so what it computes depends on its program and environment alone.
 *
 * - One mechanism, by the function called: its entry says a build-time run calls it never
 *   (`notCompileTime`, which lowering sets from the declaration), a function with code refusing as
 *   it is entered and an extern where it is bound; a host's extern has no native in such a run.
 *   The std marks its clock, random values, log and instance name so, and the runtime keeps no list.
 * - A refusal is a panic of a class of its own, as running out of fuel is, so a run's end says which
 *   function it refused (`RunFailure`'s `refused`) without reading its message; it ends the run
 *   where it stands, as any panic does, its trace showing where.
 */

import { failureMessage } from '../../../foundation/language/failures/failure-messages.ts';
import { Panic } from '../../natives/panic.ts';

export class CallRefused extends Panic {
  /** The function refused, by the name its entry gives it. */
  readonly called: string;

  constructor(called: string) {
    super(failureMessage({ kind: 'refused', called, trace: '' }));
    this.called = called;
  }
}
