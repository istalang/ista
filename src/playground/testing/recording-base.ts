/**
 * A recording `base`, for a unit test of a plug-in's host half with no page and no run
 * (docs/arch/playground-plugins.md): the test connects its host module to it, calls the
 * module's externs with a recording call, and reads what the module published, held, described and
 * asked of the program; and sends it commands as a panel would.
 */

import type { ProgramInterface } from '../../definition/formats/interface.ts';
import type { HostCall } from '../../runtime/host/boundary/host-natives.ts';
import type { CallWords } from '../protocol/runner/runner-told.ts';
import type { Base } from '../runner/stand-in.ts';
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
}

const emptyInterface: ProgramInterface = {
  program: '',
  packages: {},
  types: { read: {}, write: {} },
  starts: [],
  externs: [],
  constants: {},
  annotations: {},
};

/** A new recording base. */
export function recordingBase({
  manifest = emptyInterface,
  called,
}: RecordingBaseOptions = {}): RecordingBase {
  const published: unknown[] = [];
  const held: HostCall[] = [];
  const described = new Map<HostCall, CallWords>();
  const asked: AppAsked[] = [];
  let handler: ((command: unknown) => unknown) | undefined;
  let needsPerson = false;
  const base: Base = {
    publish: (state) => {
      published.push(forPage(state));
    },
    commands: (given) => {
      handler = given;
    },
    hold: (call) => {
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
  };
  return {
    base,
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
