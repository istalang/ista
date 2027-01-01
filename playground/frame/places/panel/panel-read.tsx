/**
 * How a panel stands now, whoever brought it (docs/arch/playground-plugins.md): what it draws
 * and counts over its session, what a tab of it is titled, and its failure. The one reading of a
 * panel, for its body and for the count that stands with it unmounted.
 *
 * A module's `report` and `titleOf` are its author's code run by the page, outside any drawing:
 * what one throws is caught here and is the panel's failure, as what its drawing throws is the
 * boundary's (panel-boundary.tsx). Uncaught, it would take the whole page down.
 */

import {
  itemName,
  type PanelReport,
  type PanelSession,
  panelSessionOf,
} from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { usePageState } from '../../../kit/page-state.ts';
import type { PanelModule } from '../../../kit/panel.ts';
import { baseSessionOf } from '../../../view/base-session.ts';
import type { PanelShown } from '../panels-listed.ts';
import { useDocked } from './docked.ts';

/** A panel shown at one of its items: a tab of the main area. */
export interface PanelAt {
  readonly panel: PanelShown;
  /** The item it was opened at there; what the page was last opened at, with none of its own. */
  readonly item?: { readonly of: unknown };
}

/** A panel as it stands now, whoever brought it: what it draws and counts, and its failure. */
interface PanelRead {
  /** The panel drawn over its session; undefined while its module is still coming. */
  readonly drawn: ReactNode | undefined;
  readonly report: PanelReport | undefined;
  /** What a tab of it is titled, at its item. */
  readonly title: string;
  /** Grows each time it is loaded again: what drew the last one is let go of. */
  readonly attempt: number;
  /** Why its latest load gave no module. */
  readonly failure: string | undefined;
  /** What its `report` or its `titleOf` threw. */
  readonly thrown: string | undefined;
  readonly reload: () => void;
}

/** What a panel's own code threw, as its failure is worded wherever it is said. */
export const thrownWords = (error: unknown): string =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

/** What `read`, a panel's own code, gives, or what it threw. */
function guarded<Read>(read: () => Read): { readonly given?: Read; readonly thrown?: string } {
  try {
    return { given: read() };
  } catch (error) {
    return { thrown: thrownWords(error) };
  }
}

/** `given` as a tab at `item` has it: its own item, and the opening only where it was opened at that item. */
const atItem = <Session extends Pick<PanelSession, 'item' | 'opening'>>(
  given: Session,
  item: unknown,
): Session => ({
  ...given,
  item,
  opening: itemName(given.item) === itemName(item) ? given.opening : undefined,
});

const over = <Session extends Pick<PanelSession, 'item' | 'opening'>>(
  module: PanelModule<Session> | undefined,
  given: Session,
  { panel, item }: PanelAt,
) => {
  const session = item === undefined ? given : atItem(given, item.of);
  const counted = guarded(() => module?.report?.(session));
  const titled = guarded(() => (item === undefined ? undefined : module?.titleOf?.(item.of)));
  return {
    drawn: module === undefined ? undefined : <module.default session={session} />,
    report: counted.given,
    title: titled.given ?? panel.title,
    thrown: counted.thrown ?? titled.thrown,
  };
};

/**
 * How a panel stands: the page's own is its module at once, over the whole view, loaded again by
 * the page alone; a stand-in's is the module the page loaded, over that stand-in's part.
 */
export function usePanelRead(at: PanelAt): PanelRead {
  const { panel } = at;
  const { view, session, modules, front } = useDocked();
  const [attempt, setAttempt] = usePageState(`panel-attempt:${panel.key}`, 0);
  if (panel.kind === 'own') {
    return {
      ...over(panel.panel, baseSessionOf(view, panel.key, session, front), at),
      attempt,
      failure: undefined,
      reload: () => setAttempt(attempt + 1),
    };
  }
  const loaded = modules.loaded.get(panel.key);
  return {
    ...over(
      loaded?.module as PanelModule<PanelSession> | undefined,
      panelSessionOf(view, panel.standIn, panel.key, front),
      at,
    ),
    attempt: loaded?.attempt ?? 0,
    failure: loaded?.failure,
    reload: () => modules.reload(panel.key),
  };
}
