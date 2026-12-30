/**
 * One of the frame's own panels rendered alone over a scripted session, for its component test:
 * with the page state a frame gives it, and what it says to the person kept for the test.
 */

import type { EventBody } from '@istalang/ista/playground';
import { render } from '@testing-library/react';
import { createElement } from 'react';
import { type Scripted, scripted } from '../../kit/scripted.test-kit.ts';
import { baseSessionOf } from '../../view/base-session.ts';
import { type BasePanel, builtIns } from '../built-in.ts';
import { Alone } from './alone.test-kit.tsx';

export interface Paneled extends Scripted {
  /** What the panel said to the person, in order. */
  readonly said: readonly string[];
  /** The panel's report as the view stands: what its tab counts. */
  readonly report: () => ReturnType<NonNullable<BasePanel['report']>> | undefined;
}

/**
 * `panel` rendered over a session that told `events`; `local` where the page reads the project's
 * files, and `answered` as the scripted session takes it.
 */
export function paneled(
  panel: BasePanel,
  events: readonly EventBody[],
  {
    local = true,
    answered,
  }: { readonly local?: boolean; readonly answered?: Parameters<typeof scripted>[0] } = {},
): Paneled {
  const script = scripted(answered);
  const said: string[] = [];
  const read = local ? script.read : undefined;
  const id = builtIns.find((builtIn) => builtIn.panel.default === panel.default)?.id;
  render(
    createElement(Alone, { panel, id, read, view: script.view, say: (note) => said.push(note) }),
  );
  script.tell(...events);
  return {
    ...script,
    said,
    report: () => panel.report?.(baseSessionOf(script.view, id, { read, say: () => undefined })),
  };
}
