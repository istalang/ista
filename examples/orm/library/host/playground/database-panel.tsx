/**
 * The Database panel of the library's playground part (database.ts): the tables there are with their rows by page,
 * the statements the program ran, and its schema as a diagram. Built from the playground's own blocks, so it looks as
 * the built-in panels do, under the head the frame gives a plug-in's panel.
 *
 * - What is chosen (the view, the table, the page) is page state, kept while the panel is closed.
 * - The first page of a table is what the part published; any other is asked of it, which only a live run answers: once
 *   the run ended the panel shows the first pages it last published, and pages no further.
 */

import type { PanelReport, PanelSession } from '@istalang/ista/playground';
import {
  Badge,
  Blocks,
  Button,
  Card,
  type Column,
  Empty,
  ErrorBox,
  Heading,
  Item,
  LinkButton,
  List,
  ranWords,
  Segmented,
  Table,
  useAsked,
  usePageState,
} from '@istalang/ista/playground/kit';
import type { ReactNode } from 'react';
import { SchemaDiagram } from './schema-diagram.tsx';
import {
  type CellShown,
  type DatabaseState,
  pageSize,
  type RowsAsked,
  type RowsPage,
  type TableShown,
} from './shown.ts';
import { ranOf, type Statement, statementsShown } from './statements.ts';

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

const views = [
  { id: 'tables', title: 'Tables' },
  { id: 'statements', title: 'Statements' },
  { id: 'schema', title: 'Schema' },
] as const;

type View = (typeof views)[number]['id'];

const PREVIOUS = 'Previous';
const NEXT = 'Next';
const FAILED = 'Failed';
const DECLARED = 'The schema the program declares';

const counted = (count: number, thing: string) => `${count} ${thing}${count === 1 ? '' : 's'}`;

const cellWords = (cell: CellShown): string | undefined =>
  cell === null ? undefined : String(cell);

const columnsOf = ({ columns }: TableShown): readonly Column[] =>
  columns.map(({ name, type, optional, keyed }) => ({
    title: keyed ? `${name} (key)` : name,
    type: `${type}${optional ? '?' : ''}`,
    numeric: type === 'integer' || type === 'real',
  }));

/** The page `page` of `table`: the published one for the first, else what the part answers while the run lives. */
function usePage(session: Session, table: TableShown, page: number): RowsPage | undefined {
  const isLive = session.run.life === 'playing' || session.run.life === 'paused';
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
  readonly table: TableShown;
}): ReactNode {
  const [page, setPage] = usePageState(`page of ${table.name}`, 0);
  const isLive = session.run.life === 'playing' || session.run.life === 'paused';
  const pages = Math.max(1, Math.ceil(table.total / pageSize));
  // After the run ended only the first page is there to show.
  const at = isLive ? Math.min(page, pages - 1) : 0;
  const shown = usePage(session, table, at);
  if (table.total === 0) {
    return <Empty title="No rows" why={`Nothing was written to ${table.name} yet.`} />;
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
        rows={rows.map((row) => row.map(cellWords))}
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
  const [chosen, setChosen] = usePageState<string | undefined>('table', undefined);
  const table = tables.find(({ name }) => name === chosen) ?? tables[0];
  if (problem !== undefined) {
    return <ErrorBox message={problem} title="The tables could not be read" />;
  }
  if (table === undefined) {
    return (
      <Empty
        title="No tables yet"
        why={
          declared.length === 0
            ? 'The database is empty. A table appears here once the program makes one.'
            : `The database is empty: the ${counted(declared.length, 'table')} of the schema ${declared.length === 1 ? 'is' : 'are'} made by its migrations, as the program applies them.`
        }
      />
    );
  }
  return (
    <>
      <Segmented
        choices={tables.map(({ name, total }) => ({ id: name, title: `${name} ${total}` }))}
        chosen={table.name}
        label="The table shown"
        onChoose={setChosen}
      />
      <Rows key={table.name} session={session} table={table} />
    </>
  );
}

function StatementRow({
  session,
  statement: { call, sql, parameters, failure },
}: {
  readonly session: Session;
  readonly statement: Statement;
}): ReactNode {
  const { site } = call;
  return (
    <Item
      badge={
        failure === undefined ? (
          <Badge tone={call.answered === undefined ? 'wait' : 'done'}>
            {call.answered === undefined ? 'Running' : (call.words?.result ?? 'Done')}
          </Badge>
        ) : (
          <Badge tone="fail">{FAILED}</Badge>
        )
      }
      code={[parameters.length === 0 ? undefined : `(${parameters.join(', ')})`, failure]
        .filter((part) => part !== undefined)
        .join('  →  ')}
      links={
        <>
          {site === undefined ? null : (
            <LinkButton onPress={() => session.openSource(site)}>
              {`${site.module}:${site.line}`}
            </LinkButton>
          )}
          <LinkButton onPress={() => session.select(call.by)}>
            {ranWords(call.by, ranOf(session))}
          </LinkButton>
        </>
      }
      mono={true}
      number={String(call.call)}
      title={sql}
    />
  );
}

function Statements({ session }: { readonly session: Session }): ReactNode {
  const { inside, elsewhere } = statementsShown(session);
  return (
    <>
      {inside.length === 0 ? (
        <Empty
          title="No statements yet"
          why={
            session.selection === undefined
              ? 'Each statement the program runs appears here with its parameters, how long it took and where it was run.'
              : 'The selected context ran none.'
          }
        />
      ) : (
        <Card>
          <List>
            {inside.toReversed().map((statement) => (
              <StatementRow key={statement.call.call} session={session} statement={statement} />
            ))}
          </List>
        </Card>
      )}
      {elsewhere > 0 ? (
        <LinkButton onPress={() => session.select(undefined)}>
          {`${counted(elsewhere, 'statement')} elsewhere: show every one`}
        </LinkButton>
      ) : null}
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
      <Heading badge={<Badge tone="off">{counted(declared.length, 'table')}</Badge>}>
        {DECLARED}
      </Heading>
      <SchemaDiagram tables={declared} />
    </>
  );
}

const shownAs = {
  tables: Tables,
  statements: Statements,
  schema: Schema,
} satisfies Record<View, (given: { readonly session: Session }) => ReactNode>;

export default function DatabasePanel({ session }: { readonly session: Session }): ReactNode {
  const [view, setView] = usePageState<View>('view', 'tables');
  const Shown = shownAs[view];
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
