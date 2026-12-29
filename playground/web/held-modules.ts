/**
 * Modules a page's bundle holds, each by an address: an example's host modules in the runner's
 * worker, a panel's module in the page. No address names a module's source in one build graph,
 * so whoever writes the page names each module once, and it is found by that name.
 */

/** Modules a bundle holds, each loaded by the address it is known at. */
export type BundledModules<Held = unknown> = Readonly<Record<string, () => Promise<Held>>>;

/** What `table` holds at `key` itself, never what an object has of its own. */
export function heldAt<Held>(table: Readonly<Record<string, Held>>, key: string): Held | undefined {
  return Object.hasOwn(table, key) ? table[key] : undefined;
}
