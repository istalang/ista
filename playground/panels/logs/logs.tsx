/**
 * Logs (docs/arch/playground.md, The run): what the code wrote, oldest first, filtered by
 * level and by text, each line leading to where it was written.
 *
 * - **No virtual list:** the session keeps a bounded number of events, and the panel draws the
 *   latest `shownAtOnce` of what matches, with a way to the earlier ones. A virtualizer
 *   (react-aria's `Virtualizer`) was weighed and left: it measures a scrolling box, which the
 *   component tests' DOM has none of, for a list the filter and the bound already keep short.
 * - The filter is the page's own, kept while the panel is away.
 */

import { things, untyped } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { Button } from '../../kit/blocks/button.tsx';
import { TextInput } from '../../kit/blocks/field.tsx';
import { Actions } from '../../kit/blocks/layout.tsx';
import { ScopedList } from '../../kit/blocks/lists/scoped-list.tsx';
import { Segmented } from '../../kit/blocks/segmented.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { capital } from '../../kit/words/capital.ts';
import { ranWords } from '../../kit/words/names.ts';
import { type FutureWords, recordedWords } from '../../kit/words/recorded.ts';
import { mayHaveMoved, siteWords } from '../../kit/words/sites.ts';
import { dayAndTime, yearOf } from '../../kit/words/times.ts';
import { decoded, writtenValue } from '../../kit/words/values.ts';
import { futureWords } from '../../view/awaited/awaited.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { hasRan } from '../../view/ran.ts';
import { PlacePanel } from '../shared/place-panel.tsx';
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

/** The fields of a line's JSON, each written by what JSON alone says of it. */
function jsonFields(fields: Line['fields']): readonly (readonly [string, string])[] {
  const given = decoded(fields);
  if (typeof given !== 'object' || given === null || Array.isArray(given)) {
    return [];
  }
  return Object.entries(given).map(([name, value]) => [name, writtenValue(value, untyped)]);
}

/**
 * A line's fields as it was logged with them: `to="omid"   days=3`. Written as the record holds
 * them where it does, a `Decimal` and a time as Variables shows one; else from the line's JSON,
 * where both are texts.
 */
function fieldsWords({ fields, recorded }: Line, futures: FutureWords): string {
  const named =
    recorded?.map(({ name, value }) => [name, recordedWords(value, futures)] as const) ??
    jsonFields(fields);
  return named.map(([name, words]) => `${name}=${words}`).join('   ');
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
  const { there } = session;
  const { site } = line;
  const fields = fieldsWords(line, futureWords(there));
  const who = 'standIn' in line.by ? `stand-in ${line.by.standIn}` : ranWords(line.by, there);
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
          <span className={mayHaveMoved(there) ? '' : 'text-ice'}>
            {siteWords(site, session.build?.taken)}
          </span>
        )}
      </span>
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

/** Why no line is drawn, as the run and the filter stand. */
function emptyWhy({ there }: BaseSession, mine: number): string {
  if (mine > 0) {
    return 'No line matches this filter.';
  }
  if (there.logs.length > 0) {
    return 'This context has not logged anything.';
  }
  return hasRan(there) ? 'The code has not called log yet.' : 'Nothing has run yet.';
}

function Lines({
  session,
  lines,
}: {
  readonly session: BaseSession;
  readonly lines: readonly Line[];
}): ReactNode {
  const year = yearOf(session.there.clock ?? 0);
  return (
    <ul className="-mx-3.5 m-0 list-none p-0">
      {lines.map((line) => (
        <LogRow key={line.id} line={line} session={session} year={year} />
      ))}
    </ul>
  );
}

const EARLIER = 'Show earlier lines';
export function Logs({ session }: { readonly session: BaseSession }): ReactNode {
  const { inside, elsewhere } = linesLogged(session);
  const futures = futureWords(session.there);
  const [filter, setFilter] = usePageState<Filter>('logs:filter', fresh);
  const sought = filter.text.toLowerCase();
  const matching = inside.filter(
    (line) =>
      (filter.level === 'all' || line.level === filter.level) &&
      `${line.text} ${fieldsWords(line, futures)}`.toLowerCase().includes(sought),
  );
  const drawn = matching.slice(-filter.drawn);
  const count = (level: Level) => inside.filter((line) => line.level === level).length;
  return (
    <PlacePanel about="What the code wrote, oldest first." session={session} title="Logs">
      <Segmented<Shown>
        choices={[
          { id: 'all', title: `All ${inside.length}` },
          ...levels.map((id) => ({ id, title: `${capital(id)} ${count(id)}` })),
        ]}
        chosen={filter.level}
        label="Level"
        onChoose={(level) => setFilter({ ...filter, level })}
      />
      <TextInput
        isLabelShown={false}
        label="Filter the lines"
        onChange={(text) => setFilter((held) => ({ ...held, text }))}
        placeholder="Filter"
        value={filter.text}
      />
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
      {/* The list is what the selection covers of the lines, as the filter narrows it. */}
      <ScopedList
        empty={{ title: 'Nothing logged', why: emptyWhy(session, inside.length) }}
        left={(left) => things(left, 'line')}
        list={{ inside: drawn, elsewhere }}
        session={session}
      >
        {(lines) => <Lines lines={lines} session={session} />}
      </ScopedList>
    </PlacePanel>
  );
}
