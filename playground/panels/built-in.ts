/**
 * The panels the page brings itself beside the frame's own two (docs/arch/playground-plugins.md):
 * each declared as a plug-in's is, an id, a title and the place it stands at, with its module
 * (kit/panel.ts) over the whole view, so the frame places, counts, mounts and replaces them as it
 * does a plug-in's. In the order of their icons.
 */

import { type BuiltInId, builtInIds, type PanelPlace } from '@istalang/ista/playground';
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
  readonly place: PanelPlace;
  readonly panel: BasePanel;
}

const panels = {
  start: { title: 'Start', place: { at: 'side', icon: 'start' }, panel: { default: Start } },
  debugger: {
    title: 'Debugger',
    place: { at: 'side', icon: 'debugger' },
    panel: { default: Debugger },
  },
  logs: { title: 'Logs', place: { at: 'bottom' }, panel: { default: Logs, report: logsReport } },
  calls: {
    title: 'Calls',
    place: { at: 'side', icon: 'calls' },
    panel: { default: Calls, report: callsReport },
  },
  answer: {
    title: 'To answer',
    place: { at: 'side', under: builtInIds.calls },
    panel: { default: ToAnswer, report: answerReport },
  },
  clock: {
    title: 'Clock',
    place: { at: 'side', under: builtInIds.debugger },
    panel: { default: Clock, report: clockReport },
  },
} as const satisfies Record<BuiltInId, Omit<BuiltIn, 'id'>>;

export const builtIns: readonly BuiltIn[] = (Object.keys(panels) as BuiltInId[]).map((id) => ({
  id: builtInIds[id],
  ...panels[id],
}));

export type BasePanel = PanelModule<BaseSession>;
