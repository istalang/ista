/**
 * Logs (docs/arch/playground.md, The run): what the code logged and the calls listed here (a
 * statement a database ran), oldest first in the order they happened, a row each
 * (docs/work/playground/design-next/Next.dc.html), each leading to where it was written.
 *
 * - **Its filter stands in the bar of its place** (`InBar`): a text sought in what a row says,
 *   what is shown (everything, the logs, or a kind of call), and Clear.
 * - **Every context's lines are listed, each naming its own in a column;** with one selected, the
 *   lines of the others are dimmed, none hidden (lines-logged.ts).
 * - **Clear hides, it deletes nothing:** the lines up to the last one of the run are left out of
 *   this page's list and of its tab's count, by the run's order, so a new run starts whole.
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
import { type Among, type LineShown, LOGGED, lineShown, soughtIn } from './line-shown.ts';
import { linesLogged, outsideOf } from './lines-logged.ts';

const shownAtOnce = 500;

/** What is shown: every line, or those of one kind (`LineShown.among`). */
type Show = typeof ALL | Among;
const ALL = 'all';

interface Filter {
  readonly show: Show;
  readonly text: string;
  /** How many of the latest matching lines are drawn. */
  readonly drawn: number;
}

const fresh: Filter = { show: 'all', text: '', drawn: shownAtOnce };

/** What the filter offers: everything, the logs, and each kind of call listed, by its plural. */
function showsOf(lines: readonly LineShown[]): readonly Choice<Show>[] {
  const called = new Map(
    lines.filter(({ among }) => among !== LOGGED).map(({ among, kind }) => [among, kind]),
  );
  return [
    { id: ALL, title: 'Everything' },
    { id: LOGGED, title: 'Logs' },
    ...[...called].map(([id, kind]) => ({ id, title: capital(things(2, kind)) })),
  ];
}

/**
 * A row's colours by its tone. Its background is said here alone, a pressed row's too (`press`): a second
 * background on the element would be decided by the stylesheet's order, and a tint lost to it.
 */
const untinted = { row: 'bg-transparent', press: 'hover:bg-card' };
const tones: Readonly<
  Record<
    LineShown['tone'],
    { readonly row: string; readonly press: string; readonly kind: string; readonly gave: string }
  >
> = {
  quiet: {
    row: `${untinted.row} text-mute`,
    press: untinted.press,
    kind: 'text-mute',
    gave: 'text-mute',
  },
  plain: {
    row: `${untinted.row} text-ink`,
    press: untinted.press,
    kind: 'text-ice',
    gave: 'text-mute',
  },
  warned: { row: 'bg-amber-t text-ink', press: '', kind: 'text-amber', gave: 'text-mute' },
  called: {
    row: `${untinted.row} text-ink`,
    press: untinted.press,
    kind: 'text-amber',
    gave: 'text-mute',
  },
  bad: { row: 'bg-err-t text-ink', press: '', kind: 'text-err', gave: 'text-err' },
};

/**
 * The drawing's columns (next.css `.lr`), with one it does not draw, what ran the line, after its
 * kind; its last 160 px where it draws 130: a line of a file with a longer name
 * (`playground.ista:18`) keeps its number, which is what the column is read for.
 */
const columns =
  'grid w-full grid-cols-[76px_74px_120px_minmax(0,1fr)_200px_160px] gap-x-3 border-0 px-4 py-[3px] text-left font-mono text-[12.5px] leading-normal small:grid-cols-[44px_64px_minmax(0,1fr)] small:px-2.5';
/** A line of another context than the one selected: told apart, never hidden. */
const OUTSIDE = 'opacity-50';
/** Under the words on a phone, where the row has no room for them beside. */
const below = 'small:col-start-3';

function LogRow({
  session,
  shown,
  isOutside,
}: {
  readonly session: BaseSession;
  readonly shown: LineShown;
  /** Whether it is outside what is selected. */
  readonly isOutside: boolean;
}): ReactNode {
  const { there } = session;
  const { site, standIn } = shown;
  const tone = tones[shown.tone];
  const row = `${columns} ${tone.row} ${isOutside ? OUTSIDE : ''}`;
  const body = (
    <>
      <span className="text-mute" title={dayAndTime(shown.at)}>
        {clockTime(shown.at)}
      </span>
      <span className={`truncate ${tone.kind}`}>{shown.kind}</span>
      <span className={`truncate text-mute ${below}`} title={shown.ran}>
        {shown.ran}
      </span>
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
        <span className="wrap-anywhere col-start-4 whitespace-pre-wrap text-text small:col-start-3">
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
        className={`${row} cursor-pointer ${tone.press}`}
        onPress={() => session.openSource(site)}
      >
        {body}
      </AriaButton>
    </li>
  );
}

/** Why no line is drawn: `all` are the run's lines, `left` those of them Clear left. */
function emptyWhy({ there }: BaseSession, all: number, left: number): string {
  if (all === 0) {
    return hasRan(there) ? 'No logs yet' : 'Nothing has run yet.';
  }
  return left === 0 ? 'Cleared. What comes next is listed here.' : 'No line matches this filter.';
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
          chosen={show}
          label="Show"
          onChoose={(chosen) => setFilter({ ...filter, show: chosen })}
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
  const lines = linesLogged(session);
  const isOutside = outsideOf(session);
  const [filter, setFilter] = usePageState<Filter>('logs:filter', fresh);
  const sought = filter.text.toLowerCase();
  // The kinds offered are the run's, so one chosen stays while Clear hides its lines.
  const shows = showsOf(lines.all.map((line) => lineShown(line, there)));
  // A kind chosen that this run lists none of shows everything, as the box then says.
  const show = shows.some(({ id }) => id === filter.show) ? filter.show : ALL;
  const matching = lines.left
    .map((line) => ({ line, shown: lineShown(line, there) }))
    .filter(
      ({ shown }) => (show === ALL || shown.among === show) && soughtIn(shown).includes(sought),
    );
  const drawn = matching.slice(-filter.drawn);
  const last = lines.all.at(-1)?.order ?? 0;
  return (
    <>
      <LogsBar
        clear={
          run === undefined || lines.left.length === 0
            ? undefined
            : () => session.clearLogs({ run, upTo: last })
        }
        filter={filter}
        setFilter={setFilter}
        show={show}
        shows={shows}
      />
      <PlacePanel of="sections" session={session} title="Logs">
        <div className="py-1">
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
              {emptyWhy(session, lines.all.length, lines.left.length)}
            </div>
          ) : (
            <ul className="m-0 list-none p-0">
              {drawn.map(({ line, shown }) => (
                <LogRow
                  isOutside={isOutside(line)}
                  key={shown.key}
                  session={session}
                  shown={shown}
                />
              ))}
            </ul>
          )}
        </div>
      </PlacePanel>
    </>
  );
}
