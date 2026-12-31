/**
 * The panels of the plug-in that stands at every place (placed.test-kit.ts), each drawing what
 * tells its place apart: a section that opens the main panel at an item, a bottom panel with a
 * button in the bar, and a main panel saying the item it was opened at.
 */

import type { PanelSession } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { InBar } from '../../kit/place/in-bar.tsx';

interface Drawn {
  readonly session: PanelSession;
}

const OPEN_A = 'Open a';
const OPEN_B = 'Open b';
const IN_BAR = 'In the bar';
const BELOW = 'below, drawn';
const OWN = 'own side, drawn';
const LOST = 'lost, drawn';

export const OwnSide = (): ReactNode => <p>{OWN}</p>;

export const Lost = (): ReactNode => <p>{LOST}</p>;

/** The section under Files: it opens the main panel at an item, by its bare id. */
export const Under = ({ session }: Drawn): ReactNode => (
  <>
    <button onClick={() => session.open('item', 'a')} type="button">
      {OPEN_A}
    </button>
    <button onClick={() => session.open('item', 'b')} type="button">
      {OPEN_B}
    </button>
  </>
);

export const Below = (): ReactNode => (
  <>
    <InBar>
      <button type="button">{IN_BAR}</button>
    </InBar>
    <p>{BELOW}</p>
  </>
);

export const Item = ({ session }: Drawn): ReactNode => (
  <p>{`item ${String(session.item)}, drawn`}</p>
);
