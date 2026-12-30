/**
 * A stand-in's panels as a plug-in ships them, for the frame's tests of what it loads: one over
 * its stand-in's state, a newer one of the same, one that throws as it is drawn, and one that
 * selects, as a panel does of a call it lists.
 */

import type { PanelSession } from '@istalang/ista/playground';
import type { ReactNode } from 'react';

export interface Mail {
  readonly sent: readonly string[];
}

const SENT = 'sent to';
const NEWER = 'the newer outbox';

export function Outbox({ session }: { readonly session: PanelSession<Mail> }): ReactNode {
  return <p>{`${SENT} ${session.state?.sent.join(', ')}`}</p>;
}

export function NewerOutbox(): ReactNode {
  return <p>{NEWER}</p>;
}

export function Broken(): ReactNode {
  throw new Error('the outbox is torn');
}

const SELECT_MAIN = 'Whole of main';

export function Selecting({ session }: { readonly session: PanelSession }): ReactNode {
  return (
    <button onClick={() => session.select({ start: 'main' })} type="button">
      {SELECT_MAIN}
    </button>
  );
}
