/**
 * A panel as the frame loads one (docs/work/playground/contracts.md §6): a module whose default
 * export draws it from its `session`, and whose `report`, a pure function of the same session,
 * gives its tab a count while the panel itself is not mounted.
 *
 * `Session` is a plug-in's `PanelSession`, the page's session with one stand-in's part, or that
 * session with the whole view for the panels the frame brings itself (panels/): one shape of module for both, so the frame draws,
 * counts and replaces every panel the same way.
 */

import type { PanelReport } from '@istalang/ista/playground';
import type { ReactNode } from 'react';

export interface PanelModule<Session> {
  readonly default: (props: { readonly session: Session }) => ReactNode;
  readonly report?: (session: Session) => PanelReport;
}

/**
 * How the frame gets a plug-in's panel: its module, once the stylesheet holding its classes is
 * in the page. `attempt` grows each time the panel is loaded again, after it threw or its file
 * changed, so a module the page already holds is never given again.
 */
export type LoadPanel = (id: string, attempt: number) => Promise<PanelModule<never>>;
