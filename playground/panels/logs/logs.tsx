/**
 * Logs (docs/work/playground/design.md §4.1): what the code wrote, oldest first, filtered by
 * level and by text, each line leading to where it was written.
 *
 * - **No virtual list:** the session keeps a bounded number of events, and the panel draws the
 *   latest `shownAtOnce` of what matches, with a way to the earlier ones. A virtualizer
 *   (react-aria's `Virtualizer`) was weighed and left: it measures a scrolling box, which the
 *   component tests' DOM has none of, for a list the filter and the bound already keep short.
 * - The filter is the page's own, kept while the panel is away.
 */

import type { ReactNode } from 'react';
import { Input, TextField } from 'react-aria-components';
import { Button } from '../../kit/blocks/button.tsx';
import { Actions, Blocks, Empty, PanelHead } from '../../kit/blocks/layout.tsx';
import { Segmented } from '../../kit/blocks/segmented.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { ranWords } from '../../kit/words/names.ts';
import { dayAndTime, yearOf } from '../../kit/words/times.ts';
import { decoded, writtenValue } from '../../kit/words/values.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { hasRan } from '../../view/ran.ts';
import { endedWords } from '../../view/run.ts';
import { Elsewhere } from '../shared/links.tsx';
import { mayHaveMoved, siteWords } from '../shared/sites.ts';
import { type Line, linesLogged } from './lines-logged.ts';

type Level = Line['level'];
type Shown = 'all' | Level;

const levels: readonly Level[] = ['debug', 'info', 'warn', 'error'];
const shownAtOnce = 500;

interface Filter {
  readonly level: Shown;
  readonly text: string;
  /** How many of the latest matching lines are drawn. */
  readonly drawn: number;
}

const fresh: Filter = { level: 'all', text: '', drawn: shownAtOnce };

/** A line's fields as it was logged with them: `to="omid"   days=3`. */
function fieldsWords(fields: Line['fields']): string {
  const given = decoded(fields);
  if (typeof given !== 'object' || given === null || Array.isArray(given)) {
    return '';
  }
  return Object.entries(given)
    .map(([name, value]) => `${name}=${writtenValue(value)}`)
    .join('   ');
}

const tones: Readonly<Record<Level, { readonly row: string; readonly level: string }>> = {
  debug: { row: 'text-mute', level: 'text-mute' },
  info: { row: '', level: 'text-ice' },
  warn: { row: 'bg-amber-t', level: 'text-amber' },
  error: { row: 'bg-err-t', level: 'text-err' },
};

function LogRow({
  session,
  line,
  year,
}: {
  readonly session: BaseSession;
  readonly line: Line;
  readonly year: number;
}): ReactNode {
  const { viewed } = session;
  const { site } = line;
  const fields = fieldsWords(line.fields);
  const who = 'standIn' in line.by ? `stand-in ${line.by.standIn}` : ranWords(line.by, viewed);
  const tone = tones[line.level];
  const row = `grid w-full grid-cols-[146px_38px_minmax(0,1fr)] gap-x-2.5 border-0 border-line border-t px-3.5 py-1.5 text-left font-mono text-[12.5px] text-ink leading-normal ${tone.row}`;
  const body = (
    <>
      <span>{dayAndTime(line.at, year)}</span>
      <span className={tone.level}>{line.level}</span>
      <span className="wrap-anywhere">{line.text}</span>
      {fields === '' ? null : (
        <span className="wrap-anywhere col-start-3 whitespace-pre-wrap text-text">{fields}</span>
      )}
      <span className="col-start-3 flex flex-wrap gap-x-2.5 font-sans text-mute">
        <span>{who}</span>
        {site === undefined ? null : (
          <span className={mayHaveMoved(viewed) ? '' : 'text-ice'}>
            {siteWords(site, viewed.build?.taken)}
          </span>
        )}
      </span>
    </>
  );
  return site === undefined ? (
    <li className={row}>{body}</li>
  ) : (
    <li>
      <button
        className={`${row} cursor-pointer bg-transparent hover:bg-card`}
        onClick={() => session.openSource(site)}
        type="button"
      >
        {body}
      </button>
    </li>
  );
}

/** Why no line is drawn, as the run and the filter stand. */
function emptyWhy({ viewed }: BaseSession, mine: number): string {
  if (mine > 0) {
    return 'No line matches this filter.';
  }
  if (viewed.logs.length > 0) {
    return 'This context has not logged anything.';
  }
  return hasRan(viewed) ? 'The code has not called log yet.' : 'Nothing has run yet.';
}

/** The lines drawn, `first` the place of the first among those matching; why there are none. */
function Lines({
  session,
  drawn,
  first,
  why,
}: {
  readonly session: BaseSession;
  readonly drawn: readonly Line[];
  readonly first: number;
  readonly why: string;
}): ReactNode {
  const year = yearOf(session.viewed.clock ?? 0);
  if (drawn.length === 0) {
    return <Empty title="Nothing logged" why={why} />;
  }
  // A line's place among the lines kept is its identity: they only ever grow at the end.
  const placed = drawn.map((line, at) => ({ line, place: first + at }));
  return (
    <ul className="-mx-3.5 m-0 list-none p-0">
      {placed.map(({ line, place }) => (
        <LogRow key={place} line={line} session={session} year={year} />
      ))}
    </ul>
  );
}

const EARLIER = 'Show earlier lines';
const titled = (title: string) => `${title[0]?.toUpperCase() ?? ''}${title.slice(1)}`;

export function Logs({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed } = session;
  const { inside, elsewhere } = linesLogged(viewed);
  const [filter, setFilter] = usePageState<Filter>('logs:filter', fresh);
  const sought = filter.text.toLowerCase();
  const matching = inside.filter(
    (line) =>
      (filter.level === 'all' || line.level === filter.level) &&
      `${line.text} ${fieldsWords(line.fields)}`.toLowerCase().includes(sought),
  );
  const drawn = matching.slice(-filter.drawn);
  const count = (level: Level) => inside.filter((line) => line.level === level).length;
  return (
    <>
      <PanelHead
        about="What the code wrote, oldest first."
        ended={endedWords(viewed)}
        moved={mayHaveMoved(viewed)}
        title="Logs"
      />
      <div className="min-h-0 flex-1 overflow-auto">
        <Blocks>
          <TextField
            aria-label="Filter the lines"
            onChange={(text) => setFilter({ ...filter, text })}
            value={filter.text}
          >
            <Input
              className="min-h-[34px] w-full rounded-[7px] border border-line2 bg-bg px-2.5 py-1.5 font-mono text-[13px] text-ink small:min-h-11"
              placeholder="Filter"
              type="text"
            />
          </TextField>
          <div>
            <Segmented<Shown>
              choices={[
                { id: 'all', title: `All ${inside.length}` },
                ...levels.map((id) => ({ id, title: `${titled(id)} ${count(id)}` })),
              ]}
              chosen={filter.level}
              label="Level"
              onChoose={(level) => setFilter({ ...filter, level })}
            />
          </div>
          {matching.length > drawn.length ? (
            <Actions note={`${matching.length - drawn.length} earlier lines`}>
              <Button
                onPress={() => setFilter({ ...filter, drawn: filter.drawn + shownAtOnce })}
                tone="ghost"
              >
                {EARLIER}
              </Button>
            </Actions>
          ) : null}
          <Lines
            drawn={drawn}
            first={matching.length - drawn.length}
            session={session}
            why={emptyWhy(session, inside.length)}
          />
          <Elsewhere count={elsewhere} session={session} what="lines" />
        </Blocks>
      </div>
    </>
  );
}
