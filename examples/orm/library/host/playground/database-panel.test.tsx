/**
 * @vitest-environment happy-dom
 *
 * The Database panel (database-panel.tsx) over a recording session, with no host half and no run: its schema, a tab
 * per table, its empty states, what its tab is called, and what it still shows once the run is over; and the list of
 * the databases that opens it (databases-panel.tsx).
 */

import { recordingSession } from '@istalang/ista/playground/testing';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { manifestOf } from './database.test-kit.ts';
import DatabasePanel, { titleOf } from './database-panel.tsx';
import DatabasesPanel from './databases-panel.tsx';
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
  name: 'main',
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

const view = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('the Database panel', () => {
  it('says so before its host half published anything', () => {
    drawn({});
    expect(text()).toContain('Nothing to show yet');
  });

  it('is called by the database it was opened at', () => {
    expect(titleOf('main')).toBe('main');
    expect(titleOf(undefined)).toBeUndefined();
  });

  it('opens on the schema, with a tab for each table the schema declares, made or not yet', () => {
    drawn({ state: stateOf(), run: live });
    expect(screen.getAllByRole('radio').map((radio) => radio.textContent)).toEqual([
      'Schema',
      'authors 0',
      'notes 0',
    ]);
    expect(screen.getByRole('img', { name: 'The schema: authors, notes' })).toBeTruthy();
    view('authors 0');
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
    expect(screen.getAllByRole('radio').map((radio) => radio.textContent)).toEqual(['Schema']);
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

  it('says so where what it held then is no longer kept', () => {
    drawn({ state: undefined, isStateLost: true, run: live, looksBack: true });
    expect(text()).toContain('No longer kept');
    expect(text()).not.toContain('Nothing to show yet');
  });
});

describe("the Database panel's schema", () => {
  it('says so where the program exports no schema', () => {
    drawn({ state: { ...stateOf(), declared: [] }, run: live });
    expect(text()).toContain('No schema');
  });

  it('shows the schema again each time it is opened, the same database or not, and keeps a table into a new run', () => {
    const first = {};
    const sessionAt = (opening: object | undefined) =>
      recordingSession<DatabaseState>({ state: stateOf(notesOf(2)), run: live, opening }).session;
    const { rerender } = render(<DatabasePanel session={sessionAt(first)} />);
    /** What the panel shows once the page stands at `opening`, the same panel drawn again. */
    const shows = (opening: object | undefined) => {
      rerender(<DatabasePanel session={sessionAt(opening)} />);
      return screen.getByRole('radio', { checked: true }).textContent;
    };
    expect(shows(first)).toBe('Schema');
    view('notes 2');
    expect(shows(first)).toBe('notes 2');
    // A new run drops the opening: nothing led the page here since.
    expect(shows(undefined)).toBe('notes 2');
    expect(shows({})).toBe('Schema');
    // The table was let go of at that opening: the next run, dropping it, brings none back.
    expect(shows(undefined)).toBe('Schema');
  });

  it("shows a table's rows where its box is pressed", () => {
    drawn({ state: stateOf(notesOf(2)), run: live });
    press('Rows of notes');
    expect(screen.getByRole('radio', { name: 'notes 2' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(text()).toContain('Rows 1 to 2 of 2');
  });

  it('draws the schema: a box a table, its key marked, a line a reference', () => {
    drawn({ state: stateOf(), run: live });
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
    const [line, ...others] = screen.getByRole('img').querySelectorAll('path');
    expect(others).toHaveLength(0);
    const [fromX, , along, , toX] = (line?.getAttribute('d') ?? '').match(/-?[\d.]+/gu) ?? [];
    expect([Number(fromX), Number(toX)]).toEqual([lane.right, lane.left]);
    expect(Number(along)).toBeGreaterThan(lane.left);
    expect(Number(along)).toBeLessThan(lane.right);
  });
});

describe('the list of databases', () => {
  const listed = (reads: Reads) => {
    const recording = recordingSession<DatabaseState>(reads);
    render(<DatabasesPanel session={recording.session} />);
    return recording;
  };

  it('names the database with how many tables it holds, one only declared being none yet', () => {
    listed({ state: stateOf(notesOf(2)), run: live });
    expect(screen.getByRole('button').textContent).toBe('main1 table');
    cleanup();
    listed({ state: stateOf(), run: live });
    expect(screen.getByRole('button').textContent).toBe('mainempty');
  });

  it('opens the database in the main area, at its name', () => {
    const { did } = listed({ state: stateOf(notesOf(2)), run: live });
    fireEvent.click(screen.getByRole('button'));
    expect(did).toEqual([{ kind: 'open', panel: 'database', item: 'main' }]);
  });

  it('marks the database while its tab is in front', () => {
    listed({ state: stateOf(), run: live });
    expect(screen.getByRole('button').getAttribute('aria-current')).toBeNull();
    cleanup();
    listed({
      state: stateOf(),
      run: live,
      isInFront: (panel, item) => panel === 'database' && item === 'main',
    });
    expect(screen.getByRole('button').getAttribute('aria-current')).toBe('true');
  });

  it('says so before its host half published anything', () => {
    listed({});
    expect(text()).toContain('Read once a build is loaded.');
  });
});
