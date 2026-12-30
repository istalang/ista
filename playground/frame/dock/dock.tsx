/**
 * The frame's panels (docs/arch/playground-plugins.md): a tab per panel listed, with its
 * count, and the open ones drawn side by side.
 *
 * - **A tab counts with its panel unmounted:** the count is the panel's `report` over the view as
 *   it stands, asked of every listed panel, open or not.
 * - **A tab is a button that says whether it is open,** never one of a tab list: locally two are
 *   open at once.
 * - **A plug-in's panel is drawn under a head of the frame's** (its name, whose it is, how the
 *   run ended). Once the run is over it shows what it last held and is still read: scrolled,
 *   its views chosen. What it sends then is the session's to refuse, so the
 *   frame takes nothing away from it. Rejected: making it inert, which also stops reading it.
 * - Under 1100px the list becomes a row of tabs and only the first open panel is drawn, so
 *   only its tab is marked: a second one open is kept for when the page is wide again.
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
import { PageStateScope, usePageState } from '../../kit/page-state.ts';
import type { PanelModule } from '../../kit/panel.ts';
import { type BaseSession, baseSessionOf } from '../../view/base-session.ts';
import { endedWords } from '../../view/run.ts';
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

/** A panel as it stands now, whoever brought it: what it draws and counts, and its failure. */
interface Standing {
  /** The panel drawn over its session; undefined while its module is still coming. */
  readonly drawn: ReactNode | undefined;
  readonly report: PanelReport | undefined;
  /** Grows each time it is loaded again: what drew the last one is let go of. */
  readonly attempt: number;
  /** Why its latest load gave no module. */
  readonly failure: string | undefined;
  readonly reload: () => void;
}

const over = <Session,>(module: PanelModule<Session> | undefined, session: Session) => ({
  drawn: module === undefined ? undefined : <module.default session={session} />,
  report: module?.report?.(session),
});

/**
 * How `panel` stands: the frame's own is its module at once, over the whole view, loaded again by
 * the page alone; a stand-in's is the module the page loaded, over that stand-in's part.
 */
function useStanding(panel: PanelShown, { view, session, modules }: Docked): Standing {
  const [attempt, setAttempt] = usePageState(`panel-attempt:${panel.key}`, 0);
  if (panel.kind === 'own') {
    return {
      ...over(panel.panel, baseSessionOf(view, panel.key, session)),
      attempt,
      failure: undefined,
      reload: () => setAttempt(attempt + 1),
    };
  }
  const loaded = modules.loaded.get(panel.key);
  return {
    ...over(
      loaded?.module as PanelModule<PanelSession> | undefined,
      panelSessionOf(view, panel.standIn, panel.key),
    ),
    attempt: loaded?.attempt ?? 0,
    failure: loaded?.failure,
    reload: () => modules.reload(panel.key),
  };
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
  const { failure, report } = useStanding(panel, docked);
  if (failure !== undefined) {
    return <span className="ml-auto font-mono text-[11.5px] text-err">{FAILED}</span>;
  }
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
  const underlined = 'text-ink shadow-[inset_0_-2px_0_var(--color-ice)]';
  /** How a tab looks by how its panel stands: drawn, open beside the one drawn, or closed. */
  const looks = {
    // A row of the list is filled; as a tab of the narrow page's row, underlined.
    drawn: isList
      ? 'bg-hover text-ink mid:bg-transparent mid:shadow-[inset_0_-2px_0_var(--color-ice)]'
      : `bg-transparent ${underlined}`,
    // Open, and not drawn while the page is narrow: a tab like any closed one there.
    beside: 'bg-hover text-ink mid:bg-transparent mid:text-mute',
    closed: 'bg-transparent text-mute hover:text-ink',
  };
  const lookOf = (key: string) => {
    if (!open.includes(key)) {
      return looks.closed;
    }
    return key === open[0] ? looks.drawn : looks.beside;
  };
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
            <div className="wrap-anywhere px-[9px] pt-3 pb-1 text-mute text-xs mid:hidden">
              {byParts(panel.group)}
            </div>
          ) : null}
          <Button
            aria-pressed={open.includes(panel.key)}
            className={`flex cursor-pointer items-center gap-[7px] whitespace-nowrap border-0 px-[9px] text-[13px] small:min-h-11 ${shape} ${lookOf(panel.key)}`}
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

/** A panel as it stands: drawn, still coming, or failed to come; its own failure kept its own. */
function Body({
  panel,
  docked,
}: {
  readonly panel: PanelShown;
  readonly docked: Docked;
}): ReactNode {
  const { drawn, attempt, failure, reload } = useStanding(panel, docked);
  if (drawn !== undefined) {
    return (
      <PanelBoundary key={attempt} onReload={reload}>
        {drawn}
      </PanelBoundary>
    );
  }
  return failure === undefined ? (
    <Blocks>
      <Empty
        title="Loading the panel"
        why="It comes from its package, and is drawn when it has arrived."
      />
    </Blocks>
  ) : (
    <PanelFailure message={failure} onReload={reload} title="This panel could not be loaded" />
  );
}

/**
 * A stand-in's panel under the frame's head, with a page state
 * of its own: its keys are its author's, who knows neither the frame's nor another panel's.
 */
function Plugged({
  panel,
  docked,
}: {
  readonly panel: PanelShown & { kind: 'plugged' };
  readonly docked: Docked;
}): ReactNode {
  const { now: viewed } = docked.session;
  return (
    <>
      <PanelHead about={panel.from} ended={endedWords(viewed)} title={panel.title} />
      <div className="min-h-0 flex-1 overflow-auto">
        <PageStateScope name={`panel:${panel.key}`}>
          <Body docked={docked} panel={panel} />
        </PageStateScope>
      </div>
    </>
  );
}

const afterSlash = /(?<=\/)/u;

/**
 * A package's address, broken between its parts where it is too long for the list: after a
 * slash, and inside a part only where the part alone is too long.
 */
function byParts(address: string): ReactNode {
  return address.split(afterSlash).map((part, at) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: an address's parts never move, and two may be alike.
    <span key={at}>
      {at === 0 ? null : <wbr />}
      {part}
    </span>
  ));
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
          {panel.kind === 'plugged' ? (
            <Plugged docked={docked} panel={panel} />
          ) : (
            <Body docked={docked} panel={panel} />
          )}
        </article>
      ))}
    </div>
  );
}
