/**
 * The panels of the plug-in that stands at every place (placed.test-kit.ts), each drawing what
 * tells its place apart: a section that opens the main panel at an item, a bottom panel with a
 * button in the bar, and a main panel saying the item it was opened at.
 */

import type { PanelSession } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { usePageState } from '../../kit/page-state.ts';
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
const TYPED = 'Typed';

export const OwnSide = (): ReactNode => <p>{OWN}</p>;

export const Lost = (): ReactNode => <p>{LOST}</p>;

/** The section under Files: it opens the main panel at an item, by its bare id, and marks the one in front. */
export const Under = ({ session }: Drawn): ReactNode => (
  <>
    <button
      aria-current={session.isInFront('item', 'a')}
      onClick={() => session.open('item', 'a')}
      type="button"
    >
      {OPEN_A}
    </button>
    <button
      aria-current={session.isInFront('item', 'b')}
      onClick={() => session.open('item', 'b')}
      type="button"
    >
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

/** It keeps what is typed in it as page state, by one key whatever the item. */
export const Item = ({ session }: Drawn): ReactNode => {
  const [typed, setTyped] = usePageState('typed', '');
  return (
    <>
      <p>{`item ${String(session.item)}, drawn`}</p>
      <input aria-label={TYPED} onChange={({ target }) => setTyped(target.value)} value={typed} />
    </>
  );
};

/** A section longer than any side panel. */
export const Long = (): ReactNode => (
  <ol>
    {Array.from({ length: 60 }, (_, at) => `row ${at + 1}`).map((row) => (
      <li key={row}>{row}</li>
    ))}
  </ol>
);
