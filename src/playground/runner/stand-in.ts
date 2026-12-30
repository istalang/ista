/**
 * A host module's playground part (docs/arch/playground-plugins.md): the optional `playground`
 * export that makes a module a stand-in, as a plug-in's author writes it, and as a runner reads it.
 *
 * - **Read as data, checked here:** a host module arrives with its `playground` export as it gave
 *   it (runtime/host/boundary/host-modules.ts), so what is wrong with one is a problem of the
 *   module, told with the others, never a throw of the runner's.
 * - **A panel's page is an address** beside its module: written relative to the host module, and
 *   resolved against it, so whoever shows the panel needs no path of the project's.
 * - `connect` is the host half: called once, before the program starts, with the base. A module
 *   run with no playground (`ista run`, a test, production) is never connected, and works as it
 *   does today.
 */

import type { ProgramInterface } from '../../definition/formats/interface.ts';
import type { HostCall } from '../../runtime/host/boundary/host-natives.ts';
import type { CallWords, PanelListed, StandInLoaded } from '../protocol/runner/runner-told.ts';

/** What `connect` gives a stand-in's host half (docs/arch/playground-plugins.md). */
export interface Base {
  /** Its observable state, as JSON, for its panels; a whole number reaches them as a number. */
  readonly publish: (state: unknown) => void;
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
