/**
 * The runtime refusing what a host asked of it, as opposed to failing: a Definition naming externs
 * no native implements, a value with no JSON form, JSON from the host that doesn't fit the type it
 * was given for (§17.3), an instance the store doesn't hold, ista code to start (§17.3), a host's
 * call into a context another program made, an operation its status doesn't allow (retrying one
 * that hasn't panicked), a snapshot whose program nothing deployed can stand for, a snapshot that
 * doesn't fit its program, one another program holds no counterpart of, a seed of the wrong length from the host's `seed` seam, a budget whose field
 * isn't a non-negative integer, a package's externs for a program that doesn't hold it, or one under
 * a key that package can't mean. A host catches these, together with the FormatError an
 * invalid or unknown-version text raises (definition/formats/format.ts), and reports them as the
 * request failing. Anything else the runtime throws is a bug, and propagates with its stack.
 */

import { FormatError } from '../definition/formats/format.ts';

type RefusalReason =
  | 'missingNatives'
  | 'noJsonForm'
  | 'unfitJson'
  | 'notPanicked'
  | 'reservedName'
  | 'notStartable'
  | 'unknownInstance'
  | 'otherProgram'
  | 'unknownDefinition'
  | 'snapshotMismatch'
  | 'untranslatable'
  | 'unfitSeed'
  | 'unfitBudget'
  | 'unknownPackage'
  | 'unknownExtern';

export class Refusal extends Error {
  override readonly name = 'Refusal';
  readonly reason: RefusalReason;

  constructor(reason: RefusalReason, message: string, options?: ErrorOptions) {
    super(message, options);
    this.reason = reason;
  }
}

/**
 * What `action` gives, or what `refused` makes of the message of a refusal it raised, such as a
 * Definition the runtime can't run or an outcome without a JSON form. Anything else the runtime
 * throws is a bug in the toolchain and propagates with its stack.
 */
export async function unlessRefused<Result, Refused>(
  action: () => Result | Promise<Result>,
  refused: (message: string) => Refused,
): Promise<Result | Refused> {
  try {
    return await action();
  } catch (error) {
    if (!isRefusal(error)) {
      throw error;
    }
    return refused(error.message);
  }
}

/** Whether `error` is the runtime refusing what a host asked, which the host reports (the banner). */
export function isRefusal(error: unknown): error is Refusal | FormatError {
  return error instanceof Refusal || error instanceof FormatError;
}
