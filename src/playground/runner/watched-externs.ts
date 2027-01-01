/**
 * A program's externs as a runner binds them: each call told to the session as it is made, and an
 * asynchronous one answered by the session alone, whatever module implements it.
 *
 * - **One path for every answer.** A module's result of an asynchronous call is told, not given
 *   to the program: the call's future is filled only when the session settles it (`settle`), as it
 *   is with a person's answer. A module so sees a resolver of its own, which tells.
 * - **A synchronous call can't be held:** the program stands in it, so it runs in its module and
 *   is only told, with what it gave.
 * - **A crash is a rejection.** A host's resolver has no way to fail its future, so the runner
 *   gives the runtime a promise beside the resolver it took (runtime/host/boundary/host-natives.ts:
 *   such a promise resolves nothing, and its rejection panics). `settle` waits until the runtime
 *   heard it, so the turn that settled a crash drives on with the panic in the world.
 * - **An extern nobody implements** is held if it is asynchronous. A synchronous one has no
 *   wrapper: a runner refuses to start a program holding one (runner.ts).
 * - A module answers as it does in any run: a promise, or the resolver; neither is the same panic
 *   a real run gives, told as a crash.
 */

import { decodeJson, encodeJson } from '../../definition/formats/codec.ts';
import { thrownMessage } from '../../foundation/structures/thrown.ts';
import {
  callHostExtern,
  type HostCall,
  type HostExterns,
  type HostResolver,
} from '../../runtime/host/boundary/host-natives.ts';
import type { Outcome, Told } from '../protocol/runner/runner-told.ts';
import { callerOf } from './told.ts';

/** An extern the program declares: its key, and whether its call gives a future. */
export interface DeclaredExtern {
  readonly key: string;
  readonly waits: boolean;
}

export interface WatchedExterns {
  /** What the program's externs are bound to. */
  readonly externs: HostExterns;
  /** Lets `outcome` through to the open call `call`; settled once the program has it. */
  readonly settle: (call: number, outcome: Outcome) => Promise<void>;
  /** The number of `call`, one a module was handed and is still running or holding. */
  readonly numberOf: (call: HostCall) => number | undefined;
  /** Whether `call` gives a future, so it can be left open: a synchronous one's value is its answer. */
  readonly waits: (call: HostCall) => boolean;
}

const crashOf = (error: unknown): Outcome => ({
  kind: 'crash',
  message: thrownMessage(error),
});

/**
 * What a module gave, as its call's outcome: the crash of the call where no JSON holds it, on
 * every path a module answers by (a value, a promise's, a resolver's), so none ends the runner.
 */
function outcomeOf(value: unknown): Outcome {
  try {
    return { kind: 'value', json: encodeJson(value ?? null) };
  } catch (error) {
    return crashOf(error);
  }
}

type Extern = HostExterns[string];

/** A call a module is handed: its number, what it was passed, and what its cancelling runs. */
interface ModuleCall {
  readonly id: number;
  readonly passed: readonly unknown[];
  readonly call: HostCall;
  readonly cancels: (() => void)[];
}

/** The calls of a runner's externs: numbered as they are made, and settled by number. */
class WatchedCalls {
  readonly #tell: (told: Told) => void;
  readonly #open = new Map<number, (outcome: Outcome) => Promise<void>>();
  readonly #numbers = new WeakMap<HostCall, number>();
  readonly #waiting = new WeakSet<HostCall>();
  #made = 0;

  constructor(tell: (told: Told) => void) {
    this.#tell = tell;
  }

  numberOf(call: HostCall): number | undefined {
    return this.#numbers.get(call);
  }

  waits(call: HostCall): boolean {
    return this.#waiting.has(call);
  }

  async settle(call: number, outcome: Outcome): Promise<void> {
    await this.#open.get(call)?.(outcome);
  }

  /** `extern` bound for a call that gives no future: run in its module, and told. */
  synchronous(key: string, extern: Extern): Extern {
    return (...given: unknown[]) => {
      const call = given.pop() as HostCall;
      const id = this.#called(key, false, given, call);
      this.#numbers.set(call, id);
      let value: unknown;
      let outcome: Outcome;
      try {
        value = callHostExtern(extern, given, call);
        outcome = outcomeOf(value);
      } catch (error) {
        this.#tell({ kind: 'answered', call: id, outcome: crashOf(error) });
        throw error;
      }
      this.#tell({ kind: 'answered', call: id, outcome });
      if (outcome.kind === 'crash') {
        throw new Error(outcome.message);
      }
      return value;
    };
  }

  /** `extern` bound for a call that gives a future, which the session alone settles. */
  asynchronous(key: string, extern: Extern | undefined): Extern {
    return (...given: unknown[]) => {
      const call = given.pop() as HostCall;
      const id = this.#called(key, true, given, call);
      const cancels: (() => void)[] = [];
      const crashed = this.#settledBySession(id, call.resolver(), cancels);
      if (extern === undefined) {
        this.#tell({ kind: 'held', call: id });
      } else {
        this.#answeredByModule(extern, { id, passed: given, call, cancels });
      }
      return crashed;
    };
  }

  /** Tells the call made, and gives its number. */
  #called(key: string, waits: boolean, passed: readonly unknown[], call: HostCall): number {
    this.#made += 1;
    this.#tell({
      kind: 'called',
      call: this.#made,
      key,
      arguments: encodeJson(passed),
      by: callerOf(call),
      site: call.site(),
      authorSite: call.authorSite(),
      waits,
      fills: call.future,
    });
    return this.#made;
  }

  /**
   * Leaves the call `id` open for the session to settle through `resolver`, the runtime's own; the
   * promise the runtime is given beside it, which only a crash settles.
   */
  #settledBySession(id: number, resolver: HostResolver, cancels: (() => void)[]): Promise<never> {
    resolver.onCancel(() => {
      this.#open.delete(id);
      this.#tell({ kind: 'withdrawn', call: id });
      for (const cancel of cancels) {
        cancel();
      }
    });
    const crashed = new Promise<never>((_, reject) => {
      this.#open.set(id, async (outcome) => {
        this.#open.delete(id);
        if (outcome.kind === 'value') {
          resolver.tryResolve(decodeJson(outcome.json, undefined, 'exact'));
          return;
        }
        reject(new Error(outcome.message));
        // The runtime's own handler was registered first, so it has run by the time this one has.
        await crashed.catch(() => undefined);
      });
    });
    return crashed;
  }

  /** Runs `extern` for a call, what it gives told as the call's answer, once. */
  #answeredByModule(extern: Extern, { id, passed, call, cancels }: ModuleCall): void {
    let isAnswered = false;
    const answered = (outcome: Outcome): boolean => {
      const isFirst = !isAnswered;
      isAnswered = true;
      if (isFirst) {
        this.#tell({ kind: 'answered', call: id, outcome });
      }
      return isFirst;
    };
    let taken: HostResolver | undefined;
    const theirs: HostCall = {
      ...call,
      resolver: () => {
        taken ??= {
          resolve: (value) => {
            answered(outcomeOf(value));
          },
          tryResolve: (value) => answered(outcomeOf(value)),
          onCancel: (callback) => {
            cancels.push(callback);
          },
        };
        return taken;
      },
    };
    this.#numbers.set(theirs, id);
    this.#waiting.add(theirs);
    let gave: unknown;
    try {
      gave = callHostExtern(extern, passed, theirs);
    } catch (error) {
      answered(crashOf(error));
      return;
    }
    if (gave instanceof Promise) {
      gave.then(
        (value: unknown) => taken === undefined && answered(outcomeOf(value)),
        (error: unknown) => answered(crashOf(error)),
      );
    } else if (taken === undefined) {
      answered(crashOf('It gave no promise and took no resolver, though it returns a Future.'));
    }
  }
}

/**
 * `declared` bound for a runner: each to `given`'s implementation of it where one is, every call
 * told through `tell`.
 */
export function watchedExterns(
  declared: readonly DeclaredExtern[],
  given: HostExterns,
  tell: (told: Told) => void,
): WatchedExterns {
  const calls = new WatchedCalls(tell);
  return {
    externs: Object.fromEntries(
      declared.flatMap(({ key, waits }) => {
        const extern = given[key];
        if (waits) {
          return [[key, calls.asynchronous(key, extern)]];
        }
        return extern === undefined ? [] : [[key, calls.synchronous(key, extern)]];
      }),
    ),
    settle: (call, outcome) => calls.settle(call, outcome),
    numberOf: (call) => calls.numberOf(call),
    waits: (call) => calls.waits(call),
  };
}
