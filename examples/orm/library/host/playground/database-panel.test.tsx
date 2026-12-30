/**
 * @vitest-environment happy-dom
 *
 * The Database panel (database-panel.tsx) over a recording session, with no host half and no run: its three views, its
 * empty states, what its tab counts, and what it still shows once the run is over.
 */

import type { PanelSession } from '@istalang/ista/playground';
import { recordingSession } from '@istalang/ista/playground/testing';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { manifestOf, statementCall } from './database.test-kit.ts';
import DatabasePanel, { report } from './database-panel.tsx';
import { tablesDeclared } from './discovered.ts';
import { type DatabaseState, pageSize, type RowsAsked, type TableShown } from './shown.ts';

afterEach(cleanup);

const text = () => document.body.textContent ?? '';

const declared = tablesDeclared(manifestOf());

const columns = [
  { name: 'id', type: 'integer', keyed: true, optional: false },
  { name: 'text', type: 'text', keyed: false, optional: true },
];

/** A table of `total` notes, its first page published. */
const notesOf = (total: number): TableShown => ({
  name: 'notes',
  columns,
  total,
  rows: Array.from({ length: Math.min(total, pageSize) }, (_, at) => [at + 1, `note ${at + 1}`]),
});

const stateOf = (...tables: readonly TableShown[]): DatabaseState => ({
  dialect: 'SQLite',
  tables,
  declared,
});

const live = { life: 'playing', build: 1 } as const;
const over = { life: 'ended', build: 1 } as const;

type Reads = Parameters<typeof recordingSession<DatabaseState>>[0];

/** The panel drawn over a session reading as `reads` says, its host half answering a page asked for. */
function drawn(reads: Reads) {
  const recording = recordingSession<DatabaseState>(reads, (did) => {
    const { page } = (did as { readonly command: RowsAsked }).command;
    return { total: 60, rows: [[page * pageSize + 1, `note ${page * pageSize + 1}`]] };
  });
  render(<DatabasePanel session={recording.session} />);
  return recording;
}

const view = (name: string | RegExp) => fireEvent.click(screen.getByRole('radio', { name }));
const statements = /^Statements \d+$/u;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const purchase = { context: 'purchase' } as const;

/** Three statements: two of the start `main`, the second refused, and one of the context `purchase` it began. */
const calls = [
  { sql: 'create table notes (id integer)', result: 'nothing written, 0.2 ms' },
  {
    sql: 'insert into notes (id, text) values (?1, ?2)',
    parameters: [1, "it's"],
    outcome: { _type: 'Err', error: { _type: 'Constraint', kind: 'unique', name: 'notes.id' } },
  },
  { sql: 'select id from notes', by: purchase, result: '1 row read, 0.1 ms' },
].map((made, at) => statementCall(at + 1, made));

const contexts = new Map([
  ['purchase', { kind: 'context', name: 'purchase', parent: { start: 'main' } }],
]) as unknown as PanelSession['contexts'];

describe('the Database panel', () => {
  it('says so before its host half published anything', () => {
    drawn({});
    expect(text()).toContain('Nothing to show yet');
  });

  it('lists the tables the schema declares before a migration made them, each with its columns', () => {
    drawn({ state: stateOf(), run: live });
    expect(screen.getAllByRole('radio').map((radio) => radio.textContent)).toEqual([
      'Tables',
      'Statements 0',
      'Schema',
      'authors 0',
      'notes 0',
    ]);
    expect(text()).toContain('No rows in authors');
    expect(text()).toContain('The table is declared, and no migration has made it yet.');
    expect(text()).toContain('idinteger, key');
  });
});

describe('the Database panel, by the tables it lists', () => {
  const kept = { ...notesOf(1), name: '_orm_done' };
  const posted = Date.parse('2026-12-29T10:00:00Z');

  it('leaves out a table the schema does not declare: the library keeps its own', () => {
    drawn({ state: stateOf(notesOf(2), kept), run: live });
    expect(text()).not.toContain('_orm_done');
  });

  it('lists every table there is where the program declares no schema', () => {
    drawn({ state: { ...stateOf(kept), declared: [] }, run: live });
    expect(text()).toContain('_orm_done 1');
    cleanup();
    drawn({ state: { ...stateOf(), declared: [] }, run: live });
    expect(text()).toContain('No tables declared');
  });

  it('writes a cell of a column declared a time to the minute, and nothing as none', () => {
    const table = {
      name: 'notes',
      columns: [...columns, { name: 'at', type: 'integer', keyed: false, optional: true }],
      total: 2,
      rows: [
        [1, 'first', posted],
        [2, null, null],
      ],
    };
    const timed = declared.map((shape) =>
      shape.name === 'notes'
        ? {
            ...shape,
            columns: [
              ...shape.columns,
              { name: 'at', type: 'Time', optional: true, references: undefined },
            ],
          }
        : shape,
    );
    drawn({ state: { ...stateOf(table), declared: timed }, run: live });
    view('notes 2');
    const [, first, second] = screen.getAllByRole('row');
    expect(first?.textContent).toBe('1first2026-12-29 10:00');
    expect(second?.textContent).toBe('2nonenone');
    expect(screen.getAllByRole('columnheader').at(-1)?.textContent).toBe('attime, optional');
  });
});

describe('the Database panel, by the rows of a table', () => {
  it('says why where the tables could not be read', () => {
    drawn({ state: { ...stateOf(), problem: 'the database is closed' }, run: live });
    expect(text()).toContain('The tables could not be read');
    expect(text()).toContain('the database is closed');
  });

  it('shows a table with its columns, the rows of its first page and its total', () => {
    drawn({ state: stateOf(notesOf(2), { ...notesOf(0), name: 'authors' }), run: live });
    view('notes 2');
    const table = screen.getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['idinteger, key', 'texttext, optional']);
    expect(text()).toContain('note 2');
    expect(text()).toContain('Rows 1 to 2 of 2');
    view('authors 0');
    expect(text()).toContain('The table is declared, and no statement has written to it.');
  });

  it('asks its host half for another page while the run is live', async () => {
    const { did } = drawn({ state: stateOf(notesOf(60)), run: live });
    view('notes 60');
    expect(text()).toContain('Rows 1 to 25 of 60');
    press('Next');
    await waitFor(() => expect(text()).toContain('Rows 26 to 26 of 60'));
    expect(did).toEqual([{ kind: 'send', command: { kind: 'rows', table: 'notes', page: 1 } }]);
    expect(text()).toContain('Page 2 of 3');
  });

  it('shows what was last published once the run is over, and pages no further', () => {
    const { did } = drawn({ state: stateOf(notesOf(60)), run: over });
    view('notes 60');
    expect(text()).toContain('Rows 1 to 25 of 60');
    expect(text()).toContain('The run ended: its first page is kept.');
    expect(screen.getByRole('button', { name: 'Next' }).hasAttribute('disabled')).toBe(true);
    view('Schema');
    expect(screen.getByRole('img', { name: 'The schema: authors, notes' })).toBeTruthy();
    expect(did).toEqual([]);
  });
});

describe('the Database panel, looking back', () => {
  it('shows the rows published then and asks for no page of now', () => {
    const { did } = drawn({ state: stateOf(notesOf(60)), run: live, looksBack: true });
    view('notes 60');
    expect(text()).toContain('Rows 1 to 25 of 60');
    expect(text()).toContain('Looking back: the first page is shown as it was then.');
    expect(screen.getByRole('button', { name: 'Next' }).hasAttribute('disabled')).toBe(true);
    expect(did).toEqual([]);
  });

  it('says so where what it held then is no longer kept, its statements still of the place', () => {
    drawn({ state: undefined, isStateLost: true, run: live, looksBack: true, calls });
    expect(text()).toContain('No longer kept');
    expect(text()).not.toContain('Nothing to show yet');
    view('Schema');
    expect(text()).toContain('No longer kept');
    view(statements);
    expect(text()).toContain('create table notes (id integer)');
  });
});

describe("the Database panel's statements", () => {
  it('lists the statements newest first: SQL, when, what each gave, its parameters by placeholder, how it failed, its line and who ran it', () => {
    const { did } = drawn({ state: stateOf(), run: live, calls, contexts });
    view(statements);
    const [third, second, first] = screen.getAllByRole('listitem');
    expect(third?.textContent).toContain('select id from notes');
    expect(third?.textContent).toContain('Thu 1 Jan, 00:00. 1 row read, 0.1 ms');
    expect(third?.textContent).not.toContain('Failed');
    expect(second?.textContent).toContain('?1 = 1, ?2 = "it\'s"');
    expect(second?.textContent).toContain('Failed');
    expect(second?.textContent).toContain('Constraint: unique notes.id');
    expect(first?.textContent).toContain('nothing written, 0.2 ms');
    fireEvent.click(within(second as HTMLElement).getByRole('button', { name: 'main:12' }));
    fireEvent.click(within(third as HTMLElement).getByRole('button', { name: 'purchase' }));
    expect(did).toEqual([
      {
        kind: 'openSource',
        location: {
          function: '/pkg/main.main',
          module: '/pkg/main',
          line: 12,
          column: 3,
          whose: 'author',
        },
      },
      { kind: 'select', selection: purchase },
    ]);
  });

  it('says how long a statement took where it failed too', () => {
    const refused = statementCall(1, {
      sql: 'insert into nowhere values (1)',
      outcome: { _type: 'Err', error: { _type: 'Invalid', message: 'no such table: nowhere' } },
      // What the host half describes a refusal with (database.ts `settled`).
      result: 'nothing written, 0.3 ms',
    });
    drawn({ state: stateOf(), run: live, calls: [refused] });
    view(statements);
    const [row] = screen.getAllByRole('listitem');
    expect(row?.textContent).toContain('Failed');
    expect(row?.textContent).toContain('no such table: nowhere');
    expect(row?.textContent).toContain('0.3 ms');
  });

  it('shows the statements the selection covers, a context it began among them, and counts the rest', () => {
    const { session, did } = drawn({
      state: stateOf(),
      run: live,
      calls,
      contexts,
      selection: purchase,
    });
    view(statements);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(text()).toContain('2 more statements in other contexts');
    fireEvent.click(screen.getByRole('button', { name: 'Show everything' }));
    expect(did).toEqual([{ kind: 'select', selection: undefined }]);
    expect(report(session)).toEqual({ count: 1, elsewhere: 2, attention: false });
    const whole = recordingSession<DatabaseState>({
      calls,
      contexts,
      selection: { start: 'main' },
    });
    expect(report(whole.session)).toEqual({ count: 3, elsewhere: 0, attention: true });
  });
});

describe("the Database panel's schema", () => {
  it('says so where nothing was run, and where the program exports no schema', () => {
    drawn({ state: { ...stateOf(), declared: [] }, run: live });
    view(statements);
    expect(text()).toContain('No statements yet');
    view('Schema');
    expect(text()).toContain('No schema');
  });

  it('draws the schema: a box a table, its key marked, a line a reference', () => {
    drawn({ state: stateOf(), run: live });
    view('Schema');
    const diagram = screen.getByRole('img', { name: 'The schema: authors, notes' });
    expect(diagram.querySelectorAll('rect')).toHaveLength(2);
    expect(diagram.textContent).toContain('idkey');
    expect(diagram.textContent).toContain('authorinteger, ref');
    expect(text()).toContain('notes.author points to authors.id.');
  });

  /** Between the two boxes of a row: authors ends at its left, notes begins at its right. */
  const lane = { left: 256, right: 312 };

  it('runs a reference along the lane between its two boxes, from the side of each, behind neither', () => {
    drawn({ state: stateOf(), run: live });
    view('Schema');
    const [line, ...others] = screen.getByRole('img').querySelectorAll('path');
    expect(others).toHaveLength(0);
    const [fromX, , along, , toX] = (line?.getAttribute('d') ?? '').match(/-?[\d.]+/gu) ?? [];
    expect([Number(fromX), Number(toX)]).toEqual([lane.right, lane.left]);
    expect(Number(along)).toBeGreaterThan(lane.left);
    expect(Number(along)).toBeLessThan(lane.right);
  });

  it('shows the statements, the one opened at marked, when another panel opens it at a statement', () => {
    drawn({ state: stateOf(), run: live, calls, contexts, item: 2 });
    const [, second] = screen.getAllByRole('listitem');
    expect(second?.getAttribute('aria-current')).toBe('true');
    view('Schema');
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });
});
