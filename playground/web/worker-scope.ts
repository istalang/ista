/**
 * A worker's own scope, as its two hosts here use it (session/session-host.ts,
 * runner-host.ts): the messages to and from whoever made the worker.
 *
 * The workspace is typed for a page (`dom`), where `self` is a window whose `postMessage` takes an
 * origin; TypeScript's worker library can't be loaded beside it. So the part of a worker's scope
 * used is stated here, once, and read off the global object.
 */

/** What a dedicated worker's scope gives its code. */
export interface WorkerScope {
  readonly postMessage: (message: unknown, transfer?: Transferable[]) => void;
  readonly addEventListener: (type: 'message', heard: (event: MessageEvent) => void) => void;
}

/** The scope of the worker this module runs in. */
export const workerScope = globalThis as unknown as WorkerScope;
