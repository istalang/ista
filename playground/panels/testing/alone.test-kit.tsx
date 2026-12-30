/**
 * One of the frame's own panels alone over a scripted session: with the page state a frame gives
 * it, and what it says to the person handed on.
 */

import { type ReactNode, useState } from 'react';
import { emptyPageState, PageStateContext } from '../../kit/page-state.ts';
import type { Scripted } from '../../kit/scripted.test-kit.ts';
import { usePlayground } from '../../kit/session/use-playground.ts';
import { baseSessionOf, type ReadSource } from '../../view/base-session.ts';
import type { BasePanel } from '../built-in.ts';

/** The panel over the script, with the page state a frame gives it. */
export function Alone({
  panel,
  id,
  script,
  read,
  say,
}: {
  readonly panel: BasePanel;
  /** The id the frame lists it under: what it is opened at. */
  readonly id: string | undefined;
  readonly script: Scripted;
  readonly read: ReadSource | undefined;
  readonly say: (note: string) => void;
}): ReactNode {
  usePlayground(script.view);
  const [state] = useState(emptyPageState);
  const Panel = panel.default;
  return (
    <PageStateContext value={state}>
      <Panel session={baseSessionOf(script.view, id, { read, say })} />
    </PageStateContext>
  );
}
