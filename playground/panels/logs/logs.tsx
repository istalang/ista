/**
 * Logs (docs/arch/playground.md, The run): what the code logged and the calls listed here (a
 * statement a database ran), oldest first in the order they happened, a row each
 * (docs/work/playground/design-next/Next.dc.html), each leading to where it was written.
 *
 * - **Its filter stands in the bar of its place** (`InBar`): a text sought in what a row says,
 *   what is shown (everything, the logs, or a kind of call), and Clear.
 * - **Clear hides, it deletes nothing:** the lines up to the last one of the run are left out of
 *   this page's list, by the run's order, so they come back with nothing and a new run starts whole.
 * - **No virtual list:** the session keeps a bounded number of events, and the panel draws the
 *   latest `shownAtOnce` of what matches, with a way to the earlier ones. A virtualizer
 *   (react-aria's `Virtualizer`) was weighed and left: it measures a scrolling box, which the
 *   component tests' DOM has none of, for a list the filter and the bound already keep short.
 * - The filter is the page's own, kept while the panel is away.
 */

import { things } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { Button } from '../../kit/blocks/button.tsx';
import { TextInput } from '../../kit/blocks/fields/field.tsx';
import { Picked } from '../../kit/blocks/fields/picked.tsx';
import { Icon } from '../../kit/blocks/icon.tsx';
import { Actions } from '../../kit/blocks/layout.tsx';
import { Elsewhere } from '../../kit/blocks/links.tsx';
import type { Choice } from '../../kit/blocks/segmented.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { InBar } from '../../kit/place/in-bar.tsx';
import { capital } from '../../kit/words/capital.ts';
import { mayHaveMoved, siteWords } from '../../kit/words/sites.ts';
import { clockTime, dayAndTime } from '../../kit/words/times.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { TippedButton } from '../../view/page/tipped-button.tsx';
import { hasRan } from '../../view/ran.ts';
import { PlacePanel } from '../shared/place-panel.tsx';
import { callKinds, type LineShown, lineShown, soughtIn } from './line-shown.ts';
import { type Line, lastOrder, linesLogged } from './lines-logged.ts';

const shownAtOnce = 500;

/** What is shown: every line, those the code logged, or the calls of one kind. */
type Show = 'all' | 'logs' | { readonly calls: string };

interface Filter {
  readonly show: Show;
  readonly text: string;
  /** How many of the latest matching lines are drawn. */
  readonly drawn: number;
}

const fresh: Filter = { show: 'all', text: '', drawn: shownAtOnce };

/** The lines of a run hidden by Clear: those ordered up to `upTo`. */
interface Cleared {
  readonly run: number;
  readonly upTo: number;
}

const isShown = (show: Show, { kind }: Line, { kind: called }: LineShown): boolean => {
  if (show === 'all') {
    return true;
  }
  return show === 'logs' ? kind === 'log' : kind === 'call' && called === show.calls;
};

/** What the filter offers: everything, the logs, and each kind of call listed, by its plural. */
function showsOf(lines: readonly Line[]): readonly (Choice<string> & { readonly show: Show })[] {
  return [
    { id: 'all', title: 'Everything', show: 'all' },
    { id: 'logs', title: 'Logs', show: 'logs' },
    ...callKinds(lines).map((kind) => ({
      id: `calls ${kind}`,
      title: capital(things(2, kind)),
      show: { calls: kind },
    })),
  ];
}

const idOf = (show: Show): string => (typeof show === 'string' ? show : `calls ${show.calls}`);

const tones: Readonly<
  Record<LineShown['tone'], { readonly row: string; readonly kind: string; readonly gave: string }>
> = {
  quiet: { row: 'text-mute', kind: 'text-mute', gave: 'text-mute' },
  plain: { row: 'text-ink', kind: 'text-ice', gave: 'text-mute' },
  warned: { row: 'bg-amber-t text-ink', kind: 'text-amber', gave: 'text-mute' },
  called: { row: 'text-ink', kind: 'text-amber', gave: 'text-mute' },
  bad: { row: 'bg-err-t text-ink', kind: 'text-err', gave: 'text-err' },
};

/**
 * The drawing's columns (next.css `.lr`), its last 160 px where it draws 130: a line of a file with a longer name
 * (`playground.ista:18`) keeps its number, which is what the column is read for.
 */
const columns =
  'grid w-full grid-cols-[76px_74px_minmax(0,1fr)_200px_160px] gap-x-3 border-0 px-4 py-[3px] text-left font-mono text-[12.5px] leading-normal small:grid-cols-[44px_64px_minmax(0,1fr)] small:px-2.5';
/** Under the words on a phone, where the row has no room for them beside. */
const below = 'small:col-start-3';

function LogRow({
  session,
  shown,
}: {
  readonly session: BaseSession;
  readonly shown: LineShown;
}): ReactNode {
  const { there } = session;
  const { site, standIn } = shown;
  const tone = tones[shown.tone];
  const row = `${columns} ${tone.row}`;
  const body = (
    <>
      <span className="text-mute" title={dayAndTime(shown.at)}>
        {clockTime(shown.at)}
      </span>
      <span className={`truncate ${tone.kind}`}>{shown.kind}</span>
      <span className="truncate" title={shown.text}>
        {shown.text}
      </span>
      <span className={`truncate ${below} ${tone.gave}`} title={shown.result}>
        {shown.result}
      </span>
      {site === undefined ? (
        <span className={`truncate text-right text-mute ${below} small:text-left`}>
          {standIn === undefined ? '' : `stand-in ${standIn}`}
        </span>
      ) : (
        <span
          className={`truncate text-right ${below} small:text-left ${mayHaveMoved(there) ? 'text-mute' : 'text-ice'}`}
        >
          {siteWords(site, session.build?.taken)}
        </span>
      )}
      {shown.fields === '' ? null : (
        <span className="wrap-anywhere col-start-3 whitespace-pre-wrap text-text">
          {shown.fields}
        </span>
      )}
    </>
  );
  return site === undefined ? (
    <li className={row}>{body}</li>
  ) : (
    <li>
      <AriaButton
        className={`${row} cursor-pointer bg-transparent hover:bg-card`}
        onPress={() => session.openSource(site)}
      >
        {body}
      </AriaButton>
    </li>
  );
}

/** Why no line is drawn, as the run, Clear and the filter stand. */
function emptyWhy({ there }: BaseSession, mine: number, isCleared: boolean): string {
  if (mine > 0) {
    return isCleared ? 'Cleared. What comes next is listed here.' : 'No line matches this filter.';
  }
  if (lastOrder(there) > 0) {
    return 'This context has not logged anything.';
  }
  return hasRan(there) ? 'No logs yet' : 'Nothing has run yet.';
}

const CLEAR = 'Clear';
const clearIcon = 'M2.5 4h5M2.5 8h7.5M2.5 12h7.5M10 2.5l3.2 3.2M13.2 2.5 10 5.7';
const EARLIER = 'Show earlier lines';

/** The filter, in the bar of the panel's place: a text, what is shown, and Clear. */
function LogsBar({
  filter,
  setFilter,
  shows,
  show,
  clear,
}: {
  readonly filter: Filter;
  readonly setFilter: (next: Filter) => void;
  readonly shows: ReturnType<typeof showsOf>;
  /** What is shown, among `shows`. */
  readonly show: Show;
  /** Hides the lines so far; none while there is nothing to hide. */
  readonly clear: (() => void) | undefined;
}): ReactNode {
  return (
    <InBar>
      <div className="ml-auto flex min-w-0 items-center gap-1.5">
        <TextInput
          isLabelShown={false}
          label="Filter logs"
          onChange={(text) => setFilter({ ...filter, text })}
          placeholder="Filter"
          stands="bar"
          value={filter.text}
        />
        <Picked
          choices={shows}
          chosen={idOf(show)}
          label="Show"
          onChoose={(id) =>
            setFilter({ ...filter, show: shows.find((choice) => choice.id === id)?.show ?? 'all' })
          }
        />
        <TippedButton
          className="grid h-[26px] w-[26px] flex-none cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-mute hover:bg-hover hover:text-ink small:h-11 small:w-11"
          isDisabled={clear === undefined}
          onPress={() => clear?.()}
          said={CLEAR}
        >
          <Icon path={clearIcon} />
        </TippedButton>
      </div>
    </InBar>
  );
}

export function Logs({ session }: { readonly session: BaseSession }): ReactNode {
  const { there } = session;
  const run = there.run?.run;
  const { inside, elsewhere } = linesLogged(session);
  const [filter, setFilter] = usePageState<Filter>('logs:filter', fresh);
  const [cleared, setCleared] = usePageState<Cleared | undefined>('logs:cleared', undefined);
  const upTo = cleared !== undefined && cleared.run === run ? cleared.upTo : 0;
  const sought = filter.text.toLowerCase();
  const shows = showsOf(inside);
  // A kind chosen that this run lists none of shows everything, as the box then says.
  const show = shows.some(({ id }) => id === idOf(filter.show)) ? filter.show : 'all';
  const matching = inside
    .filter(({ order }) => order > upTo)
    .map((line) => ({ line, shown: lineShown(line) }))
    .filter(({ line, shown }) => isShown(show, line, shown) && soughtIn(shown).includes(sought));
  const drawn = matching.slice(-filter.drawn);
  const last = lastOrder(there);
  return (
    <>
      <LogsBar
        clear={
          run === undefined || last <= upTo ? undefined : () => setCleared({ run, upTo: last })
        }
        filter={filter}
        setFilter={setFilter}
        show={show}
        shows={shows}
      />
      <PlacePanel lays="itself" session={session} title="Logs">
        <div className="min-h-0 flex-1 overflow-auto py-1">
          {matching.length > drawn.length ? (
            <div className="px-4 py-1">
              <Actions note={`${matching.length - drawn.length} earlier lines`}>
                <Button
                  onPress={() => setFilter({ ...filter, drawn: filter.drawn + shownAtOnce })}
                  tone="ghost"
                >
                  {EARLIER}
                </Button>
              </Actions>
            </div>
          ) : null}
          {drawn.length === 0 ? (
            <div className="px-4 py-2 text-[13px] text-mute">
              {emptyWhy(session, inside.length, upTo > 0)}
            </div>
          ) : (
            <ul className="m-0 list-none p-0">
              {drawn.map(({ shown }) => (
                <LogRow key={shown.key} session={session} shown={shown} />
              ))}
            </ul>
          )}
          {elsewhere === 0 ? null : (
            <div className="px-4 py-1">
              <Elsewhere count={elsewhere} session={session} what={things(elsewhere, 'line')} />
            </div>
          )}
        </div>
      </PlacePanel>
    </>
  );
}
