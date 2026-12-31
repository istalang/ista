/**
 * The Database panel of the library's playground part (database.ts): the program's tables with their rows by page
 * (tables-listed.ts), the statements it ran (statements-view.tsx), and its schema as a diagram (schema-diagram.tsx). Built from the playground's own blocks, so it looks as
 * the built-in panels do, under the head the frame gives a plug-in's panel.
 *
 * - What is chosen (the view, the table, the page) is page state, kept while the panel is closed.
 * - The first page of a table is what the part published; any other is asked of it, which only a live run answers: once
 *   the run ended the panel shows the first pages it last published, and pages no further.
 * - Looking back, it shows what the part had published by the place (`session.state` is of then), and the statements
 *   run by then. It asks for no other page, which would be the database's of now; and where what was published then
 *   is held no more (`isStateLost`), the tables and the schema say so, never the rows of now in their place.
 */

import type { PanelReport, PanelSession } from '@istalang/ista/playground';
import {
  Blocks,
  Button,
  Card,
  type Column,
  Empty,
  ErrorBox,
  Row,
  Segmented,
  stamp,
  Table,
  Text,
  useAsked,
  useChosenUntil,
  usePageState,
} from '@istalang/ista/playground/kit';
import type { ReactNode } from 'react';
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
import { type ColumnListed, kindWords, type TableListed, tablesListed } from './tables-listed.ts';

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

/** Why the tables and the schema are not drawn: nothing was published yet, or what was then is held no more. */
const NOT_YET = {
  title: 'Nothing to show yet',
  why: 'The database is read once a build is loaded with this stand-in.',
};
const LOST = {
  title: 'No longer kept',
  why: 'What the database held at this place is no longer kept: only its last few states are. The statements are still those of the place. Go to the present to see its rows.',
};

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
  columns.map((column) => ({
    title: column.name,
    type: kindWords(column),
    numeric: numeric.has(column.type),
  }));

/**
 * Whether another page can be asked for: the run still answers (a part's commands are refused once it ended), and
 * the page looks at now. A page asked while looking back would be the database's of now, shown as of then.
 */
const canAskPage = ({ run, looksBack }: Session) =>
  (run.life === 'playing' || run.life === 'paused') && !looksBack;

/** Why only the first page is shown, where no other can be asked for. */
const firstPageWords = ({ looksBack }: Session) =>
  looksBack
    ? 'Looking back: the first page is shown as it was then.'
    : 'The run ended: its first page is kept.';

/** The page `page` of `table`: the published one for the first, else what the part answers while the run lives. */
function usePage(session: Session, table: TableListed, page: number): RowsPage | undefined {
  const canAsk = canAskPage(session);
  const asked = useAsked<RowsPage>(
    page > 0 && canAsk
      ? {
          // Asked again as the table changes under it.
          key: `${table.name} ${page} ${table.total}`,
          ask: async () => {
            const answer = await session.send({
              kind: 'rows',
              table: table.name,
              page,
            } satisfies RowsAsked);
            return answer.kind === 'done' ? (answer.result as RowsPage) : undefined;
          },
        }
      : undefined,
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
  const canAsk = canAskPage(session);
  const count = Math.max(1, Math.ceil(table.total / pageSize));
  // With no other to ask for, only the first page is there to show.
  const at = canAsk ? Math.min(page, count - 1) : 0;
  const shown = usePage(session, table, at);
  if (table.total === 0) {
    return (
      <>
        <Card>
          {table.columns.map((column) => (
            <Row
              key={column.name}
              mono={true}
              title={column.name}
              tone="wait"
              value={kindWords(column)}
            />
          ))}
        </Card>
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
      {count > 1 ? (
        <div className="flex items-center gap-2">
          <Button isDisabled={!canAsk || at === 0} onPress={() => setPage(at - 1)}>
            {PREVIOUS}
          </Button>
          <Button isDisabled={!canAsk || at >= count - 1} onPress={() => setPage(at + 1)}>
            {NEXT}
          </Button>
          <span className="text-[12px] text-mute">
            {canAsk ? `Page ${at + 1} of ${count}` : firstPageWords(session)}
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
        title="No tables declared"
        why="The program declares no table. Declare one and it appears here with its columns, before it has any rows."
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

export default function DatabasePanel({ session }: { readonly session: Session }): ReactNode {
  // Opened at a statement by another panel, it shows the statements, until the person chooses a view.
  const [chosen, setView] = useChosenUntil<View>('view', session.item);
  const view = chosen ?? (session.item === undefined ? 'tables' : 'statements');
  const Shown = shownAs[view];
  const views = [
    { id: 'tables', title: 'Tables' },
    { id: 'statements', title: `Statements ${statementsShown(session).inside.length}` },
    { id: 'schema', title: 'Schema' },
  ] as const;
  return (
    <Blocks>
      <Segmented choices={views} chosen={view} label="What is shown" onChoose={setView} />
      {view === 'statements' || session.state !== undefined ? (
        <Shown session={session} />
      ) : (
        <Empty {...(session.isStateLost ? LOST : NOT_YET)} />
      )}
    </Blocks>
  );
}
