/**
 * A database of the program in the main area (database.ts, `{ at: 'main' }`), opened at its name from the list under
 * the files (databases-panel.tsx): its schema as a diagram (schema-diagram.tsx), then a tab per table with its rows
 * by page (tables-listed.ts). Built from the playground's own blocks, so it looks as the built-in panels do.
 *
 * - **It opens on the schema, each time it is opened** (`session.opening`); a table's rows by its tab, or by its box
 *   in the diagram.
 * - The statements it ran are no part of it: each is a line of Logs, among what the program logged (database.ts).
 * - What is chosen (the tab, the page) is page state, kept while another tab is in front.
 * - The first page of a table is what the part published; any other is asked of it, which only a live run answers: once
 *   the run ended the panel shows the first pages it last published, and pages no further.
 * - Looking back, it shows what the part had published by the place (`session.state` is of then). It asks for no other
 *   page, which would be the database's of now; and where what was published then is held no more (`isStateLost`),
 *   it says so, never the rows of now in their place.
 */

import type { PanelSession } from '@istalang/ista/playground';
import {
  Blocks,
  Button,
  Card,
  type Column,
  Empty,
  ErrorBox,
  isLive,
  Row,
  resultOf,
  Segmented,
  stamp,
  Table,
  Text,
  useAsked,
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
import { type ColumnListed, kindWords, type TableListed, tablesListed } from './tables-listed.ts';

type Session = PanelSession<DatabaseState>;

/** Its tab is named by the database it was opened at. */
export const titleOf = (item: unknown): string | undefined =>
  typeof item === 'string' ? item : undefined;

/** Why nothing is drawn: nothing was published yet, or what was then is held no more. */
const NOT_YET = {
  title: 'Nothing to show yet',
  why: 'The database is read once a build is loaded with this stand-in.',
};
const LOST = {
  title: 'No longer kept',
  why: 'What the database held at this place is no longer kept: only its last few states are. Go to the present to see its rows.',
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
const canAskPage = (session: Session) => isLive(session) && !session.looksBack;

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
          ask: async () =>
            resultOf(
              await session.send({ kind: 'rows', table: table.name, page } satisfies RowsAsked),
            ) as RowsPage | undefined,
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

function Schema({
  state: { declared },
  onOpen,
}: {
  readonly state: DatabaseState;
  /** Shows the rows of the table so named. */
  readonly onOpen: (table: string) => void;
}): ReactNode {
  return declared.length === 0 ? (
    <Empty
      title="No schema"
      why="The program exports no schema: a public constant made by `Schema.of` is drawn here."
    />
  ) : (
    <>
      <SchemaDiagram onOpen={onOpen} tables={declared} />
      {referencesOf(declared).map(({ from, to }) => (
        <Text key={from} muted={true}>{`${from} points to ${to}.`}</Text>
      ))}
    </>
  );
}

const SCHEMA = 'schema';

/** The table a person chose, and the opening of the panel it was chosen after. */
interface TableChosen {
  readonly table?: string | undefined;
  readonly since: object | undefined;
}

/**
 * The table whose rows are shown; with none, the schema. A choice holds until the panel is opened
 * again, which shows the schema: where no opening stands (a new run dropped it), nothing led the
 * page here since, and the choice holds.
 *
 * Rejected: the kit's `useChosenUntil`, which lets go of a choice as its lead goes too, so a table
 * looked at would give way to the schema at every new run.
 */
const tableChosen = ({ table, since }: TableChosen, opening: object | undefined) =>
  opening === undefined || opening === since ? table : undefined;
const tabOf = (table: string) => `table ${table}`;

function Shown({
  session,
  state,
}: {
  readonly session: Session;
  readonly state: DatabaseState;
}): ReactNode {
  const listed = tablesListed(state);
  const [chosen, setChosen] = usePageState<TableChosen>('table', { since: undefined });
  const choose = (name: string | undefined) => setChosen({ table: name, since: session.opening });
  const table = listed.find(({ name }) => name === tableChosen(chosen, session.opening));
  const tabs = [
    { id: SCHEMA, title: 'Schema' },
    ...listed.map(({ name, total }) => ({ id: tabOf(name), title: `${name} ${total}` })),
  ];
  return (
    <>
      <Segmented
        choices={tabs}
        chosen={table === undefined ? SCHEMA : tabOf(table.name)}
        label="What is shown"
        onChoose={(tab) => choose(listed.find(({ name }) => tabOf(name) === tab)?.name)}
      />
      {state.problem === undefined ? null : (
        <ErrorBox message={state.problem} title="The tables could not be read" />
      )}
      {table === undefined ? (
        <Schema onOpen={choose} state={state} />
      ) : (
        <Rows key={table.name} session={session} table={table} />
      )}
    </>
  );
}

export default function DatabasePanel({ session }: { readonly session: Session }): ReactNode {
  const { state } = session;
  return (
    <Blocks>
      {state === undefined ? (
        <Empty {...(session.isStateLost ? LOST : NOT_YET)} />
      ) : (
        <Shown session={session} state={state} />
      )}
    </Blocks>
  );
}
