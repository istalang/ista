/**
 * The program's databases, listed under the files (database.ts, `{ at: 'side', under: 'files' }`): each with how
 * many tables it holds, opening its panel in the main area (database-panel.tsx) at its name.
 *
 * A row as the explorer's files are drawn beside it (docs/work/playground/design-next/next.css, `.fl`), so the list
 * reads as part of that side panel: the page's own database icon, the name, and the count at the row's end, marked
 * as the file in front is while its database is the tab in front.
 */

import type { PanelSession } from '@istalang/ista/playground';
import { counted, PanelIcon } from '@istalang/ista/playground/kit';
import type { ReactNode } from 'react';
import { type DatabaseState, panelIds } from './shown.ts';
import { tablesListed } from './tables-listed.ts';

type Session = PanelSession<DatabaseState>;

const NOT_YET = 'Read once a build is loaded.';
const LOST = 'What it held at this place is no longer kept.';
const EMPTY = 'empty';

/** How many tables `state`'s database holds, in words: those made, a table only declared being none yet. */
function tablesWords(state: DatabaseState): string {
  const made = tablesListed(state).filter((table) => table.made).length;
  return made === 0 ? EMPTY : counted(made, 'table');
}

const iconSize = 14;

export default function DatabasesPanel({ session }: { readonly session: Session }): ReactNode {
  const { state } = session;
  if (state === undefined) {
    return (
      <p className="m-0 px-3.5 pb-1.5 text-[12px] text-mute">
        {session.isStateLost ? LOST : NOT_YET}
      </p>
    );
  }
  const isOpen = session.isInFront(panelIds.database, state.name);
  return (
    <ul className="m-0 list-none p-0 pb-1.5">
      <li>
        <button
          aria-current={isOpen ? 'true' : undefined}
          className={`flex h-6 w-full cursor-pointer items-center gap-[7px] border-0 pr-3 pl-[29px] text-left text-[13px] small:h-11 ${isOpen ? 'bg-hover text-ink' : 'bg-transparent text-text hover:bg-raise'}`}
          onClick={() => session.open(panelIds.database, state.name)}
          type="button"
        >
          <PanelIcon name="database" size={iconSize} tone="text-ice" />
          <span className="min-w-0 truncate">{state.name}</span>
          <span className="ml-auto flex-none text-[12px] text-mute">{tablesWords(state)}</span>
        </button>
      </li>
    </ul>
  );
}
