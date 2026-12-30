/**
 * The Database panel of the library's playground part (database.ts): the program's tables with their rows by page
 * (tables-listed.ts), the statements it ran (statements-view.tsx), and its schema as a diagram (schema-diagram.tsx). Built from the playground's own blocks, so it looks as
 * the built-in panels do, under the head the frame gives a plug-in's panel.
 *
 * - What is chosen (the view, the table, the page) is page state, kept while the panel is closed.
 * - The first page of a table is what the part published; any other is asked of it, which only a live run answers: once
 *   the run ended the panel shows the first pages it last published, and pages no further.
 */

import type { PanelReport, PanelSession } from '@istalang/ista/playground';
import {
  Blocks,
  Button,
  type Column,
  Empty,
  ErrorBox,
  Segmented,
  stamp,
  Table,
  Text,
  useAsked,
  usePageState,
} from '@istalang/ista/playground/kit';
import { type ReactNode, useEffect } from 'react';
import { referencesOf, SchemaDiagram } from './schema-diagram.tsx';
import {
  type CellShown,
  type DatabaseState,
  pageSize,
  type RowsAsked,
  type RowsPage,
} from './shown.ts';
import { statementsShown } from './statements.ts';
import { Statements } from './statements-view.tsx';
import { type ColumnListed, type TableListed, tablesListed } from './tables-listed.ts';

type Session = PanelSession<DatabaseState>;

/** The panel's tab: the statements of the selection, those of others, and whether one failed. */
export function report(session: Session): PanelReport {
  const { inside, elsewhere } = statementsShown(session);
  return {
    count: inside.length,
    elsewhere,
    attention: inside.some(({ failure }) => failure !== undefined),
  };
}

type View = 'tables' | 'statements' | 'schema';

const PREVIOUS = 'Previous';
const NEXT = 'Next';

/** A cell in words: nothing as none, a time of a column declared one to the minute. */
function cellWords(cell: CellShown, { timed }: ColumnListed): string | undefined {
  if (cell === null) {
    return undefined;
  }
  return timed && typeof cell === 'number' ? stamp(cell) : String(cell);
}

const numeric: ReadonlySet<string> = new Set(['integer', 'real', 'decimal']);

const columnsOf = ({ columns }: TableListed): readonly Column[] =>
  columns.map(({ name, type, optional, keyed }) => ({
    title: keyed ? `${name} (key)` : name,
    type: `${type}${optional ? '?' : ''}`,
    numeric: numeric.has(type),
  }));

/** Whether the run still answers: a part's commands are refused once it ended. */
const lives = ({ run }: Session) => run.life === 'playing' || run.life === 'paused';

/** The page `page` of `table`: the published one for the first, else what the part answers while the run lives. */
function usePage(session: Session, table: TableListed, page: number): RowsPage | undefined {
  const isLive = lives(session);
  const asked = useAsked<RowsPage>(
    // Asked again as the table changes under it.
    page > 0 && isLive ? `${table.name} ${page} ${table.total}` : undefined,
    async () => {
      const answer = await session.send({
        kind: 'rows',
        table: table.name,
        page,
      } satisfies RowsAsked);
      return answer.kind === 'done' ? (answer.result as RowsPage) : undefined;
    },
  );
  return page === 0 ? table : asked;
}

function Rows({
  session,
  table,
}: {
  readonly session: Session;
  readonly table: TableListed;
}): ReactNode {
  const [page, setPage] = usePageState(`page of ${table.name}`, 0);
  const isLive = lives(session);
  const pages = Math.max(1, Math.ceil(table.total / pageSize));
  // After the run ended only the first page is there to show.
  const at = isLive ? Math.min(page, pages - 1) : 0;
  const shown = usePage(session, table, at);
  if (table.total === 0) {
    return (
      <>
        <Table columns={columnsOf(table)} rows={[]} />
        <Empty
          title={`No rows in ${table.name}`}
          why={
            table.made
              ? 'The table is declared, and no statement has written to it.'
              : 'The table is declared, and no migration has made it yet.'
          }
        />
      </>
    );
  }
  const rows = shown?.rows ?? [];
  const first = at * pageSize;
  return (
    <>
      <Table
        columns={columnsOf(table)}
        foot={
          shown === undefined
            ? 'Reading…'
            : `Rows ${first + 1} to ${first + rows.length} of ${table.total}`
        }
        rows={rows.map((row) =>
          row.map((cell, place) => {
            const column = table.columns[place];
            return column === undefined ? undefined : cellWords(cell, column);
          }),
        )}
      />
      {pages > 1 ? (
        <div className="flex items-center gap-2">
          <Button isDisabled={!isLive || at === 0} onPress={() => setPage(at - 1)}>
            {PREVIOUS}
          </Button>
          <Button isDisabled={!isLive || at >= pages - 1} onPress={() => setPage(at + 1)}>
            {NEXT}
          </Button>
          <span className="text-[12px] text-mute">
            {isLive ? `Page ${at + 1} of ${pages}` : 'The run ended: its first page is kept.'}
          </span>
        </div>
      ) : null}
    </>
  );
}

function Tables({ session }: { readonly session: Session }): ReactNode {
  const { tables = [], declared = [], problem } = session.state ?? {};
  const listed = tablesListed({ tables, declared });
  const [chosen, setChosen] = usePageState<string | undefined>('table', undefined);
  const table = listed.find(({ name }) => name === chosen) ?? listed[0];
  if (problem !== undefined) {
    return <ErrorBox message={problem} title="The tables could not be read" />;
  }
  if (table === undefined) {
    return (
      <Empty
        title="No tables yet"
        why="The database is empty, and the program declares no schema. A table appears here once the program makes one."
      />
    );
  }
  return (
    <>
      <Segmented
        choices={listed.map(({ name, total }) => ({ id: name, title: `${name} ${total}` }))}
        chosen={table.name}
        label="The table shown"
        onChoose={setChosen}
      />
      <Rows key={table.name} session={session} table={table} />
    </>
  );
}

function Schema({ session }: { readonly session: Session }): ReactNode {
  const { declared = [] } = session.state ?? {};
  return declared.length === 0 ? (
    <Empty
      title="No schema"
      why="The program exports no schema: a public constant made by `Schema.of` is drawn here."
    />
  ) : (
    <>
      <SchemaDiagram tables={declared} />
      {referencesOf(declared).map(({ from, to }) => (
        <Text key={from} muted={true}>{`${from} points to ${to}.`}</Text>
      ))}
    </>
  );
}

const shownAs = {
  tables: Tables,
  statements: Statements,
  schema: Schema,
} satisfies Record<View, (given: { readonly session: Session }) => ReactNode>;

/**
 * The view shown and how one is chosen. Opened at a statement by another panel, it shows the statements; what was
 * opened is remembered, so the person's next choice of a view stands.
 */
function useView(session: Session): readonly [View, (view: View) => void] {
  const [view, setView] = usePageState<View>('view', 'tables');
  const [opened, setOpened] = usePageState<unknown>('opened', undefined);
  const { item } = session;
  useEffect(() => {
    if (item !== undefined && item !== opened) {
      setOpened(item);
      setView('statements');
    }
  }, [item, opened, setOpened, setView]);
  return [view, setView];
}

export default function DatabasePanel({ session }: { readonly session: Session }): ReactNode {
  const [view, setView] = useView(session);
  const Shown = shownAs[view];
  const views = [
    { id: 'tables', title: 'Tables' },
    { id: 'statements', title: `Statements ${statementsShown(session).inside.length}` },
    { id: 'schema', title: 'Schema' },
  ] as const;
  return (
    <Blocks>
      <Segmented choices={views} chosen={view} label="What is shown" onChoose={setView} />
      {session.state === undefined ? (
        <Empty
          title="Nothing to show yet"
          why="The database is read once a build is loaded with this stand-in."
        />
      ) : (
        <Shown session={session} />
      )}
    </Blocks>
  );
}
