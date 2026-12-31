/**
 * The panels the frame brings itself (docs/arch/playground-plugins.md): each as a panel
 * module (kit/panel.ts) over the whole view, so the frame counts, mounts and replaces them as it
 * does a plug-in's. In the order of their tabs: what begins a run, where it stands, what it wrote,
 * what it asked, what waits for the person and for a time; the Debugger is the one open at first
 * (frame/layout/layout.ts).
 */

import { type BuiltInId, builtInIds } from '@istalang/ista/playground';
import type { PanelModule } from '../kit/panel.ts';
import type { BaseSession } from '../view/base-session.ts';
import { answerReport } from './answer/answer-report.ts';
import { ToAnswer } from './answer/to-answer.tsx';
import { Calls } from './calls/calls.tsx';
import { callsReport } from './calls/calls-made.ts';
import { Clock } from './clock/clock.tsx';
import { clockReport } from './clock/timers-due.ts';
import { Debugger } from './debugger/debugger.tsx';
import { logsReport } from './logs/lines-logged.ts';
import { Logs } from './logs/logs.tsx';
import { Start } from './start/start.tsx';

export interface BuiltIn {
  readonly id: string;
  readonly title: string;
  readonly panel: BasePanel;
}

const panels = {
  start: { title: 'Start', panel: { default: Start } },
  debugger: { title: 'Debugger', panel: { default: Debugger } },
  logs: { title: 'Logs', panel: { default: Logs, report: logsReport } },
  calls: { title: 'Calls', panel: { default: Calls, report: callsReport } },
  answer: { title: 'To answer', panel: { default: ToAnswer, report: answerReport } },
  clock: { title: 'Clock', panel: { default: Clock, report: clockReport } },
} as const satisfies Record<BuiltInId, Omit<BuiltIn, 'id'>>;

export const builtIns: readonly BuiltIn[] = (Object.keys(panels) as BuiltInId[]).map((id) => ({
  id: builtInIds[id],
  ...panels[id],
}));

export type BasePanel = PanelModule<BaseSession>;
