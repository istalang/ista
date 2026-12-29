/**
 * The frame's panels (docs/work/playground/contracts.md §6): a tab per panel listed, with its
 * count, and the open ones drawn side by side.
 *
 * - **A tab counts with its panel unmounted:** the count is the panel's `report` over the view as
 *   it stands, asked of every listed panel, open or not.
 * - **A tab is a button that says whether it is open,** never one of a tab list: locally two are
 *   open at once.
 * - **A plug-in's panel is drawn under a head of the frame's** (its name, whose it is, how the
 *   run ended) and is inert once the run is over: it shows what it last held (design.md §10).
 * - Under 1100px the list becomes a row of tabs and only the first open panel is drawn.
 */

import {
  type PanelReport,
  type PanelSession,
  panelSessionOf,
  type View,
} from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { Blocks, Empty, PanelHead } from '../../kit/blocks/layout.tsx';
import { usePageState } from '../../kit/page-state.ts';
import type { PanelModule } from '../../kit/panel.ts';
import type { BaseSession } from '../../panels/shared/base-session.ts';
import { endedWords, isEnded } from '../../panels/shared/run-words.ts';
import type { Mode } from '../layout.ts';
import { PanelBoundary, PanelFailure } from './panel-boundary.tsx';
import type { PanelModules } from './panel-modules.ts';
import type { PanelShown } from './panels-listed.ts';

/** What every panel of the page is drawn from. */
export interface Docked {
  readonly view: View;
  readonly session: BaseSession;
  readonly modules: PanelModules;
}

type Plugged = PanelModule<PanelSession>;

function reportOf(panel: PanelShown, { view, session, modules }: Docked): PanelReport | undefined {
  if (panel.builtIn !== undefined) {
    return panel.builtIn.panel.report?.(session);
  }
  const module = modules.loaded.get(panel.key)?.module as Plugged | undefined;
  return panel.standIn === undefined
    ? undefined
    : module?.report?.(panelSessionOf(view, panel.standIn, panel.key));
}

const FAILED = 'Error';
const DOT = '•';

/** A tab's count: its items, a dot where all of them are outside the selection, or its panel's failure. */
function Count({
  panel,
  docked,
}: {
  readonly panel: PanelShown;
  readonly docked: Docked;
}): ReactNode {
  const loaded = docked.modules.loaded.get(panel.key);
  if (loaded?.failure !== undefined) {
    return <span className="ml-auto font-mono text-[11.5px] text-err">{FAILED}</span>;
  }
  const report = reportOf(panel, docked);
  if (report === undefined || report.count + report.elsewhere === 0) {
    return null;
  }
  const hot = report.attention
    ? 'rounded-[5px] bg-amber px-1.5 py-px font-medium text-on'
    : 'text-mute';
  return report.count === 0 ? (
    <span
      className="ml-auto font-mono text-[11.5px] text-mute"
      title={`${report.elsewhere} in other contexts`}
    >
      {DOT}
    </span>
  ) : (
    <span className={`ml-auto font-mono text-[11.5px] ${hot}`}>{report.count}</span>
  );
}

export function Tabs({
  panels,
  open,
  onOpen,
  mode,
  docked,
}: {
  readonly panels: readonly PanelShown[];
  readonly open: readonly string[];
  readonly onOpen: (key: string) => void;
  readonly mode: Mode;
  readonly docked: Docked;
}): ReactNode {
  const isList = mode === 'local';
  const shape = isList
    ? 'min-h-8 w-full rounded-[7px] text-left mid:min-h-11 mid:w-auto mid:rounded-none'
    : 'min-h-11';
  const on = isList
    ? 'bg-hover text-ink mid:bg-transparent mid:shadow-[inset_0_-2px_0_var(--color-ice)]'
    : 'text-ink shadow-[inset_0_-2px_0_var(--color-ice)]';
  return (
    <nav
      aria-label="Panels"
      className={
        isList
          ? 'flex flex-col gap-px overflow-auto border-line border-r px-1.5 py-2 mid:flex-row mid:gap-0 mid:border-r-0 mid:border-b mid:py-0'
          : 'flex min-h-11 overflow-x-auto border-line border-b px-1.5 [scrollbar-width:none]'
      }
    >
      {panels.map((panel, at) => (
        <div className="contents" key={panel.key}>
          {isList && panel.group !== panels[at - 1]?.group ? (
            <div className="px-[9px] pt-3 pb-1 text-mute text-xs mid:hidden">{panel.group}</div>
          ) : null}
          <Button
            aria-pressed={open.includes(panel.key)}
            className={`flex cursor-pointer items-center gap-[7px] whitespace-nowrap border-0 bg-transparent px-[9px] text-[13px] small:min-h-11 ${shape} ${open.includes(panel.key) ? on : 'text-mute hover:text-ink'}`}
            onPress={() => onOpen(panel.key)}
          >
            {panel.title}
            <Count docked={docked} panel={panel} />
          </Button>
        </div>
      ))}
    </nav>
  );
}

/** A plug-in's panel as its module stands: drawn, still coming, or failed to come. */
function PluggedBody({
  panel,
  docked,
}: {
  readonly panel: PanelShown;
  readonly docked: Docked;
}): ReactNode {
  const { view, modules } = docked;
  const loaded = modules.loaded.get(panel.key);
  const module = loaded?.module as Plugged | undefined;
  const reload = () => modules.reload(panel.key);
  if (panel.standIn === undefined) {
    return null;
  }
  if (module !== undefined) {
    return (
      <PanelBoundary key={loaded?.attempt} onReload={reload}>
        <module.default session={panelSessionOf(view, panel.standIn, panel.key)} />
      </PanelBoundary>
    );
  }
  return loaded?.failure === undefined ? (
    <Blocks>
      <Empty
        title="Loading the panel"
        why="It comes from its package, and is drawn when it has arrived."
      />
    </Blocks>
  ) : (
    <PanelFailure
      message={loaded.failure}
      onReload={reload}
      title="This panel could not be loaded"
    />
  );
}

function PluggedPanel({
  panel,
  docked,
}: {
  readonly panel: PanelShown;
  readonly docked: Docked;
}): ReactNode {
  const { viewed } = docked.session;
  return (
    <>
      <PanelHead about={panel.from ?? ''} ended={endedWords(viewed)} title={panel.title} />
      <div className="min-h-0 flex-1 overflow-auto" inert={isEnded(viewed)}>
        <PluggedBody docked={docked} panel={panel} />
      </div>
    </>
  );
}

function OwnPanel({
  panel,
  docked,
}: {
  readonly panel: PanelShown;
  readonly docked: Docked;
}): ReactNode {
  const [attempt, setAttempt] = usePageState(`panel-attempt:${panel.key}`, 0);
  const Panel = panel.builtIn?.panel.default;
  return Panel === undefined ? null : (
    <PanelBoundary key={attempt} onReload={() => setAttempt(attempt + 1)}>
      <Panel session={docked.session} />
    </PanelBoundary>
  );
}

/** The open panels, side by side; under 1100px the first alone. */
export function Slots({
  panels,
  open,
  docked,
}: {
  readonly panels: readonly PanelShown[];
  readonly open: readonly string[];
  readonly docked: Docked;
}): ReactNode {
  const shown = open.flatMap((key) => panels.find((panel) => panel.key === key) ?? []);
  return (
    <div className="grid min-h-0 min-w-0 auto-cols-[minmax(0,1fr)] grid-flow-col">
      {shown.map((panel, at) => (
        <article
          aria-label={panel.title}
          className={`flex min-h-0 min-w-0 flex-col border-line border-r last:border-r-0 ${at === 0 ? '' : 'mid:hidden'}`}
          key={panel.key}
        >
          {panel.builtIn === undefined ? (
            <PluggedPanel docked={docked} panel={panel} />
          ) : (
            <OwnPanel docked={docked} panel={panel} />
          )}
        </article>
      ))}
    </div>
  );
}
