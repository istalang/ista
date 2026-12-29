/**
 * The modules of the plug-ins' panels as the frame holds them
 * (docs/work/playground/contracts.md §6): every listed panel's module is loaded, mounted or not,
 * since its `report` counts its tab; loaded again with the next attempt when its file changed
 * (a `panel` event) or when the person asks after it threw.
 *
 * - **The module in use stays until its next is there:** a panel being loaded again is drawn as
 *   it was, never blank, and swapped when the new one, with its stylesheet, has arrived.
 * - **An attempt is asked once:** `loadPanel` may be slow, and a render must not ask again.
 */

import { useEffect, useRef, useState } from 'react';
import type { LoadPanel, PanelModule } from '../../kit/panel.ts';

interface PanelLoaded {
  readonly attempt: number;
  /** The module in use; none before the first arrived. */
  readonly module: PanelModule<never> | undefined;
  /** Why the latest attempt gave none. */
  readonly failure: string | undefined;
}

export interface PanelModules {
  readonly loaded: ReadonlyMap<string, PanelLoaded>;
  /** Loads the panel `key` again, with its next attempt. */
  readonly reload: (key: string) => void;
}

const said = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** The modules of the panels `keys`; `changed` is each changed panel's attempt, as the session tells it. */
export function usePanelModules(
  keys: readonly string[],
  loadPanel: LoadPanel,
  changed: ReadonlyMap<string, number>,
): PanelModules {
  const [loaded, setLoaded] = useState<ReadonlyMap<string, PanelLoaded>>(new Map());
  const [retries, setRetries] = useState<ReadonlyMap<string, number>>(new Map());
  const asked = useRef(new Set<string>());
  useEffect(() => {
    // Both only grow, so their sum names an attempt once.
    const attempts = keys.map((key) => ({
      key,
      attempt: (changed.get(key) ?? 0) + (retries.get(key) ?? 0),
    }));
    for (const { key, attempt } of attempts.filter(
      (each) => !asked.current.has(`${each.key}:${each.attempt}`),
    )) {
      asked.current.add(`${key}:${attempt}`);
      const arrived = (module: PanelModule<never> | undefined, failure: string | undefined) =>
        setLoaded((held) => {
          const before = held.get(key);
          // A slower, older attempt never replaces a newer one.
          return before !== undefined && before.attempt > attempt
            ? held
            : new Map(held).set(key, { attempt, module: module ?? before?.module, failure });
        });
      loadPanel(key, attempt).then(
        (module) => arrived(module, undefined),
        (error: unknown) => arrived(undefined, said(error)),
      );
    }
  }, [keys, loadPanel, changed, retries]);
  return {
    loaded,
    reload: (key) => setRetries((held) => new Map(held).set(key, (held.get(key) ?? 0) + 1)),
  };
}
