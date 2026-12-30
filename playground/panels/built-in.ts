/**
 * The panels the frame brings itself (docs/arch/playground-plugins.md): each as a panel
 * module (kit/panel.ts) over the whole view, so the frame counts, mounts and replaces them as it
 * does a plug-in's. In the order of their tabs: what begins a run, where it stands, what it wrote,
 * what it asked, what waits for the person and for a time; the Debugger is the one open at first
 * (frame/layout.ts).
 *
 * Source is a panel only where the page holds no editor: there the read-only viewer is where a
 * `file:line` link goes.
 */

import type { PanelModule } from '../kit/panel.ts';
import type { BaseSession } from '../view/base-session.ts';
import { answerReport } from './answer/answer-report.ts';
import { ToAnswer } from './answer/to-answer.tsx';
import { type BuiltInId, builtInIds } from './built-in-ids.ts';
import { Calls } from './calls/calls.tsx';
import { callsReport } from './calls/calls-made.ts';
import { Clock } from './clock/clock.tsx';
import { clockReport } from './clock/timers-due.ts';
import { Debugger } from './debugger/debugger.tsx';
import { logsReport } from './logs/lines-logged.ts';
import { Logs } from './logs/logs.tsx';
import { Source } from './source/source.tsx';
import { Start } from './start/start.tsx';

export interface BuiltIn {
  readonly id: string;
  readonly title: string;
  readonly panel: BasePanel;
  /** Shown only where the page shows source read only. */
  readonly needsReader?: true;
}

const panels = {
  start: { title: 'Start', panel: { default: Start } },
  debugger: { title: 'Debugger', panel: { default: Debugger } },
  logs: { title: 'Logs', panel: { default: Logs, report: logsReport } },
  calls: { title: 'Calls', panel: { default: Calls, report: callsReport } },
  answer: { title: 'To answer', panel: { default: ToAnswer, report: answerReport } },
  clock: { title: 'Clock', panel: { default: Clock, report: clockReport } },
  source: { title: 'Source', panel: { default: Source }, needsReader: true },
} as const satisfies Record<BuiltInId, Omit<BuiltIn, 'id'>>;

export const builtIns: readonly BuiltIn[] = (Object.keys(panels) as BuiltInId[]).map((id) => ({
  id: builtInIds[id],
  ...panels[id],
}));

export type BasePanel = PanelModule<BaseSession>;
