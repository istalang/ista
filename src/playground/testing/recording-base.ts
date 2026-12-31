/**
 * A recording `base`, for a unit test of a plug-in's host half with no page and no run
 * (docs/arch/playground-plugins.md): the test connects its host module to it, calls the
 * module's externs as the base binds them (`externs`) with a recording call, and reads what the
 * module published, held, described and asked of the program; and sends it commands as a panel
 * would.
 *
 * It gives what a runner's base gives by the runner's own units: the hearing and the latest-only
 * reading (runner/stand-ins/heard-externs.ts), and the rule of what can be held (`holdRefusal`). So
 * a host half is heard, published and refused here as it is in a run, and only the telling differs.
 */

import type { ProgramInterface } from '../../definition/formats/interface.ts';
import type { HostCall, HostExterns } from '../../runtime/host/boundary/host-natives.ts';
import { mountedExterns } from '../../runtime/host/boundary/mounted-externs.ts';
import type { CallWords } from '../protocol/runner/runner-told.ts';
import { heardExterns, latestOnly } from '../runner/stand-ins/heard-externs.ts';
import { type Base, type Hearing, holdRefusal } from '../runner/stand-ins/stand-in.ts';
import { forPage } from '../runner/told.ts';

/** What a host half asked of the program. */
export type AppAsked =
  | { readonly kind: 'start'; readonly function: string; readonly arguments: readonly unknown[] }
  | {
      readonly kind: 'call';
      readonly context: string;
      readonly function: string;
      readonly arguments: readonly unknown[];
    };

/** A `base` that records, and what it recorded. */
export interface RecordingBase {
  /** What to connect the host half to. */
  readonly base: Base;
  /**
   * The host module's `externs` as a base binds them: each call heard by the host half, and known
   * to `hold` where the manifest declares its extern, since no run calls another. With `mount`, of
   * the package the manifest holds there, keyed as the program keys them (a library's host module).
   */
  readonly externs: (externs: HostExterns, mount?: string) => HostExterns;
  /** Every state published, in order; the last is what a panel reads. */
  readonly published: readonly unknown[];
  /** The calls left for the person. */
  readonly held: readonly HostCall[];
  /** How each described call reads. */
  readonly described: ReadonlyMap<HostCall, CallWords>;
  /** Whether it last said something of its own waits for the person. */
  readonly needsPerson: boolean;
  /** What it asked of the program, in order. */
  readonly asked: readonly AppAsked[];
  /** Sends `command` as a panel does; what the host half's handler gave. */
  readonly command: (command: unknown) => Promise<unknown>;
}

/** What a test gives a recording base. */
export interface RecordingBaseOptions {
  /** The build's interface the host half reads; an empty program's without one. */
  readonly manifest?: ProgramInterface;
  /** What a call into a context gives; `undefined` without one. */
  readonly called?: (asked: Extract<AppAsked, { kind: 'call' }>) => unknown;
  /** The folder the host half keeps files in, the test's to make and remove; none, as in a page. */
  readonly scratch?: string;
}

/** How a recording base names its host half where it refuses it something. */
const standIn = 'The host half';

const emptyInterface: ProgramInterface = {
  program: '',
  packages: {},
  types: { read: {}, write: {} },
  starts: [],
  externs: [],
  constants: {},
  annotations: {},
};

/**
 * The calls a recording base's module was handed, for a program of `manifest`: its externs as a
 * base binds them, and why one of the calls can't be held.
 */
function handedCalls(manifest: ProgramInterface) {
  /** Each call handed of an extern the manifest declares, with whether it gives a future. */
  const waits = new WeakMap<HostCall, boolean>();
  return {
    bound: (
      externs: HostExterns,
      mount: string | undefined,
      hearing: () => Hearing | undefined,
    ): HostExterns => {
      const keyed =
        mount === undefined ? externs : mountedExterns(externs, mount, manifest.packages);
      return Object.fromEntries(
        Object.entries(heardExterns(keyed, hearing)).map(([key, extern]) => [
          key,
          (...given: unknown[]) => {
            const declared = manifest.externs.find((each) => each.key === key);
            if (declared !== undefined) {
              waits.set(given.at(-1) as HostCall, declared.async);
            }
            return (extern as (...passed: unknown[]) => unknown)(...given);
          },
        ]),
      );
    },
    refusal: (call: HostCall): string | undefined =>
      holdRefusal(standIn, { isOpen: waits.has(call), waits: waits.get(call) ?? false }),
  };
}

/** A new recording base. */
export function recordingBase({
  manifest = emptyInterface,
  called,
  scratch,
}: RecordingBaseOptions = {}): RecordingBase {
  const published: unknown[] = [];
  const held: HostCall[] = [];
  const described = new Map<HostCall, CallWords>();
  const asked: AppAsked[] = [];
  const handed = handedCalls(manifest);
  let hearing: Hearing | undefined;
  let handler: ((command: unknown) => unknown) | undefined;
  let needsPerson = false;
  const publish = (state: unknown) => {
    published.push(forPage(state));
  };
  const base: Base = {
    publish,
    publishes: (read) => latestOnly(read, publish),
    hears: (given) => {
      hearing = given;
    },
    commands: (given) => {
      handler = given;
    },
    hold: (call) => {
      const refusal = handed.refusal(call);
      if (refusal !== undefined) {
        throw new Error(refusal);
      }
      held.push(call);
      return new Promise<never>(() => undefined);
    },
    describe: (call, words) => {
      described.set(call, { ...described.get(call), ...words });
    },
    needsPerson: (open) => {
      needsPerson = open;
    },
    app: {
      start: (function_, arguments_ = []) => {
        asked.push({ kind: 'start', function: function_, arguments: arguments_ });
      },
      call: (context, function_, arguments_ = []) => {
        const call = { kind: 'call', context, function: function_, arguments: arguments_ } as const;
        asked.push(call);
        return Promise.resolve(called?.(call));
      },
    },
    manifest,
    scratch: scratch === undefined ? undefined : () => scratch,
  };
  return {
    base,
    externs: (externs, mount) => handed.bound(externs, mount, () => hearing),
    published,
    held,
    described,
    asked,
    get needsPerson() {
      return needsPerson;
    },
    command: async (command) => {
      if (handler === undefined) {
        throw new Error('The host half takes no commands.');
      }
      return forPage(await handler(command));
    },
  };
}

/** A call of an extern as a test makes it, with what its resolver was given. */
export interface RecordingCall {
  /** What to pass an extern as its last argument. */
  readonly call: HostCall;
  /** The values its resolver took, in order. */
  readonly resolved: readonly unknown[];
  /** Lets go of the call, as a program that no longer awaits it does. */
  readonly cancel: () => void;
}

/** A call by the live run `name`, as a host module's extern is handed one. */
export function recordingCall(name = 'main'): RecordingCall {
  const resolved: unknown[] = [];
  const cancels: (() => void)[] = [];
  let isOpen = true;
  const take = (value: unknown) => {
    const took = isOpen;
    if (took) {
      isOpen = false;
      resolved.push(value);
    }
    return took;
  };
  const resolver = {
    resolve: (value: unknown) => {
      take(value);
    },
    tryResolve: take,
    onCancel: (callback: () => void) => {
      cancels.push(callback);
    },
  };
  return {
    call: {
      by: { kind: 'live', name },
      program: '',
      effect: undefined,
      resolver: () => resolver,
      site: () => undefined,
      authorSite: () => undefined,
      job: () => undefined,
      future: undefined,
    },
    resolved,
    cancel: () => {
      isOpen = false;
      for (const cancel of cancels.splice(0)) {
        cancel();
      }
    },
  };
}
