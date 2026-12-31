/**
 * A host module's playground part (docs/arch/playground-plugins.md): the optional `playground`
 * export that makes a module a stand-in, as a plug-in's author writes it, and as a runner reads it.
 *
 * - **Read as data, checked here:** a host module arrives with its `playground` export as it gave
 *   it (runtime/host/boundary/host-modules.ts), so what is wrong with one is a problem of the
 *   module, told with the others, never a throw of the runner's.
 * - **A panel's page is an address** beside its module: written relative to the host module, and
 *   resolved against it, so whoever shows the panel needs no path of the project's.
 * - **What every stand-in needs is the base's:** its externs heard, its state read one reading at
 *   a time, a folder to keep files in. A host half so wraps no extern and names no path of the
 *   machine's.
 * - **One rule of what can be held** (`holdRefusal`), read by a runner's base and a test's, so a
 *   host half tested alone is refused what a run refuses it.
 * - `connect` is the host half: called once, before the program starts, with the base. A module
 *   run with no playground (`ista run`, a test, production) is never connected, and works as it
 *   does today.
 */

import type { ProgramInterface } from '../../../definition/formats/interface.ts';
import type { HostCall } from '../../../runtime/host/boundary/host-natives.ts';
import type { CallWords, PanelListed, StandInLoaded } from '../../protocol/runner/runner-told.ts';

/** A call of one of a stand-in's own externs, as its hearing is told of it. */
export interface CallHeard {
  readonly key: string;
  /** What it was passed, in order, without the call. */
  readonly arguments: readonly unknown[];
  /** The call its module was handed: what `describe` and `hold` take. */
  readonly call: HostCall;
}

/** What a stand-in hears of its own externs (runner/stand-ins/heard-externs.ts). */
export interface Hearing {
  /** An extern is asked, before its module runs it. */
  readonly asked?: (heard: CallHeard) => void;
  /**
   * What its module gave, once it did, and the milliseconds it took. What either throws is
   * dropped: a hearing changes nothing of the call.
   */
  readonly settled?: (heard: CallHeard, gave: unknown, took: number) => void;
}

/** What `connect` gives a stand-in's host half (docs/arch/playground-plugins.md). */
export interface Base {
  /** Its observable state, as JSON, for its panels; a whole number reaches them as a number. */
  readonly publish: (state: unknown) => void;
  /**
   * Publishes what `read` gives, awaited, whenever the function this gives is called: one reading
   * at a time, the last asking always read (runner/stand-ins/heard-externs.ts `latestOnly`). For a
   * state read from outside the module, where `publish` alone would let an older reading land last.
   */
  readonly publishes: (read: () => unknown) => () => void;
  /** Tells `hearing` of every call of the module's own externs, in place of what was heard before. */
  readonly hears: (hearing: Hearing) => void;
  /** What the person asks of it in a panel; the handler's result, awaited, is the command's answer. */
  readonly commands: (handler: (command: unknown) => unknown) => void;
  /**
   * Leaves the asynchronous `call` pending until the person answers it: an extern gives back what
   * this gives, which never settles, the person's answer reaching the program past the module.
   */
  readonly hold: (call: HostCall) => Promise<never>;
  /** How `call`, one of its own, reads. */
  readonly describe: (call: HostCall, words: CallWords) => void;
  /** Says whether something of its own waits for the person, so play holds the clock. */
  readonly needsPerson: (open: boolean) => void;
  readonly app: {
    /** Starts `function`, by its start key, with `arguments_` as JSON values. */
    readonly start: (function_: string, arguments_?: readonly unknown[]) => void;
    /** Calls `function` into the running `context`; its result as a JSON value. */
    readonly call: (
      context: string,
      function_: string,
      arguments_?: readonly unknown[],
    ) => Promise<unknown>;
  };
  /** The build's interface. */
  readonly manifest: ProgramInterface;
  /**
   * A folder of this stand-in's alone, empty at each clean start, made when first asked for and
   * removed by whoever runs the playground; undefined where there is no disk, as in a page.
   */
  readonly scratch: (() => string) | undefined;
}

/**
 * Why `standIn` can't hold a call; undefined where it can. `isOpen`: the call is one its module
 * was handed and is still running; `waits`: it gives a future.
 */
export function holdRefusal(
  standIn: string,
  { isOpen, waits }: { readonly isOpen: boolean; readonly waits: boolean },
): string | undefined {
  if (!isOpen) {
    return `${standIn} held what is no call of its own still running.`;
  }
  // Its value is its answer, given as its module returns: nothing would ever wait on a hold.
  return waits
    ? undefined
    : `${standIn} held a call that gives no future, which can't be left open.`;
}

/** A host module's `playground` export. */
export interface PlaygroundPart {
  readonly id: string;
  readonly summary?: string;
  readonly connect?: (base: Base) => void;
  /** Each panel's page is its module's address, relative to the host module's. */
  readonly panels?: readonly PanelListed[];
}

const isText = (value: unknown): value is string => typeof value === 'string';

/** Whether `value` lists a panel: an id, a title and a page, each a text. */
function isPanel(value: unknown): value is PanelListed {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const { id, title, page } = value as Record<string, unknown>;
  return isText(id) && isText(title) && isText(page);
}

/**
 * The playground part `exported` is, of the host module `host` names, loaded from `url`: the part
 * and how it is listed, its panels' pages resolved; or what is wrong with it.
 */
export function standInOf(
  { host, url }: { readonly host: string; readonly url: string },
  exported: unknown,
):
  | { readonly part: PlaygroundPart; readonly listed: StandInLoaded }
  | { readonly problem: string } {
  const wrong = (what: string) => ({ problem: `${host}: its playground export ${what}.` });
  if (exported === null || typeof exported !== 'object') {
    return wrong("isn't an object");
  }
  const { id, summary, connect, panels = [] } = exported as Record<string, unknown>;
  if (!isText(id) || id === '') {
    return wrong('has no id');
  }
  if (summary !== undefined && !isText(summary)) {
    return wrong('has a summary that is no text');
  }
  if (connect !== undefined && typeof connect !== 'function') {
    return wrong('has a connect that is no function');
  }
  if (!(Array.isArray(panels) && panels.every(isPanel))) {
    return wrong('lists a panel without an id, a title and a page');
  }
  return {
    part: exported as PlaygroundPart,
    listed: {
      id,
      host,
      summary,
      panels: panels.map((panel) => ({ ...panel, page: new URL(panel.page, url).href })),
    },
  };
}
