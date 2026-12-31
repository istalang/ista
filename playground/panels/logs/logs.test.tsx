/**
 * @vitest-environment happy-dom
 *
 * Logs over a scripted session: what the code and the stand-ins wrote and the calls listed there,
 * in the run's order, by text and by kind, and Clear.
 */

import type { EventBody, EventOf, RecordedField, RecordedValue } from '@istalang/ista/playground';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ended, ready, waiting } from '../testing/leave.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { logsReport } from './lines-logged.ts';
import { Logs } from './logs.tsx';

afterEach(cleanup);

const panel = { default: Logs, report: logsReport };
const text = () => document.body.textContent ?? '';
const FILTER = 'Filter logs';
/** The instant a line's time field holds, as its JSON says it. */
const logged = '2026-12-29T10:00:00.000Z';

/** A line a stand-in logged with `fields`, its call `given` them. */
const line = (words: string, fields: string, given: readonly RecordedField[]): EventBody => ({
  kind: 'log',
  order: 1,
  level: 'info',
  text: words,
  fields,
  recorded: { kind: 'struct', type: '', fields: given },
  by: { standIn: 'mail' },
  at: 0,
  where: { before: 0 },
  site: undefined,
});

/** A statement the database stand-in ran, worded as it words one: a call listed in Logs. */
const statement = (
  call: number,
  order: number,
  words: NonNullable<EventOf<'call'>['words']>,
): EventBody => ({
  kind: 'call',
  call,
  order,
  state: 'done',
  toAnswer: false,
  key: '/pkg/db.execute(String)',
  waits: true,
  arguments: '[]',
  outcome: { kind: 'value', json: 'null' },
  asked: 0,
  askedWhere: { before: 0 },
  answered: 0,
  host: '/pkg/db',
  by: { start: 'requestLeave#1' },
  site: undefined,
  authorSite: undefined,
  words: { noun: 'statement', listed: 'logs', ...words },
});

/**
 * `waiting`'s two lines are ordered 3 and 4: one statement before them, one between, one after. The
 * session numbers in whole numbers; a fraction here puts one between two the kit already numbered.
 */
const select = 7;
const update = 8;
const insert = 9;
const beforeBoth = 2.5;
const between = 3.5;
const afterBoth = 6;
/** How many lines `waiting` logged, and how many statements run beside them. */
const lines = 2;
const ran = 3;

const withStatements: readonly EventBody[] = [
  ...waiting,
  statement(select, beforeBoth, { title: 'select 1', result: '1 row read' }),
  statement(update, between, { title: 'update stock', result: '1 row written' }),
  statement(insert, afterBoth, {
    title: 'insert into events',
    result: 'no such table: events',
    failed: true,
  }),
];

const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent ?? '');
const show = (title: string) =>
  fireEvent.change(screen.getByLabelText('Show'), {
    target: {
      value: [...screen.getByLabelText<HTMLSelectElement>('Show').options].find(
        (option) => option.text === title,
      )?.value,
    },
  });

describe('Logs', () => {
  it('has nothing before anything ran', () => {
    const { report } = paneled(panel, ready);
    expect(text()).toContain('Nothing has run yet.');
    expect(report()?.count).toBe(0);
  });

  it('lists each line with its fields and where it came from, a stand-in too', () => {
    const { report } = paneled(panel, waiting);
    expect(text()).toContain('asked for approval');
    expect(text()).toContain('days=3');
    expect(text()).toContain('stand-in mail');
    expect(report()?.count).toBe(2);
  });

  it('shows the lines holding a text', () => {
    paneled(panel, waiting);
    fireEvent.change(screen.getByLabelText(FILTER), { target: { value: 'slow' } });
    expect(text()).not.toContain('asked for approval');
    expect(text()).toContain('mail is slow');
    fireEvent.change(screen.getByLabelText(FILTER), { target: { value: 'nothing like it' } });
    expect(text()).not.toContain('mail is slow');
  });

  it("lists every context's lines whatever is selected, those outside it told apart, and counts them all", () => {
    const { report, view } = paneled(panel, withStatements);
    act(() => {
      view.select({ start: 'requestLeave#1' });
    });
    expect(report()).toMatchObject({ count: lines + ran, elsewhere: 0 });
    const dimmed = screen
      .getAllByRole('listitem')
      .filter((row) => row.outerHTML.includes('opacity-50'))
      .map((row) => row.textContent ?? '');
    // A stand-in's own words are no context's: outside any selection made.
    expect(dimmed).toHaveLength(1);
    expect(dimmed[0]).toContain('mail is slow');
  });

  it('names what ran each line, and finds a line by it', () => {
    paneled(panel, withStatements);
    expect(rows()[0]).toContain('requestLeave 1');
    fireEvent.change(screen.getByLabelText(FILTER), { target: { value: 'requestleave 1' } });
    expect(rows().every((row) => row.includes('requestLeave 1'))).toBe(true);
    expect(text()).not.toContain('mail is slow');
  });

  it('keeps the lines after the run ended', () => {
    paneled(panel, ended.finished);
    expect(text()).toContain('Ended');
    expect(text()).toContain('asked for approval');
  });
});

describe('a call its stand-in lists in Logs', () => {
  it('is a line among the logged ones, in the order of the run, with what it gave', () => {
    const { report } = paneled(panel, withStatements);
    expect(
      rows().map((row) =>
        [
          ...row.matchAll(
            /select 1|asked for approval|update stock|mail is slow|insert into events/gu,
          ),
        ].join(),
      ),
    ).toEqual([
      'select 1',
      'asked for approval',
      'update stock',
      'mail is slow',
      'insert into events',
    ]);
    expect(rows()[0]).toContain('statement');
    expect(rows()[0]).toContain('1 row read');
    expect(report()?.count).toBe(lines + ran);
  });

  it('raises the tab where one failed, and says what the database said', () => {
    const { report } = paneled(panel, withStatements);
    expect(rows().at(-1)).toContain('no such table: events');
    expect(report()?.attention).toBe(true);
    cleanup();
    expect(paneled(panel, withStatements.slice(0, -1)).report()?.attention).toBe(false);
  });

  it('is shown alone, or left out, by what the filter shows', () => {
    paneled(panel, withStatements);
    show('Statements');
    expect(rows()).toHaveLength(ran);
    expect(text()).not.toContain('asked for approval');
    show('Logs');
    expect(rows()).toHaveLength(lines);
    expect(text()).not.toContain('select 1');
    show('Everything');
    expect(rows()).toHaveLength(lines + ran);
  });

  it('offers no kind of call where the run listed none', () => {
    paneled(panel, waiting);
    const offered = [...screen.getByLabelText<HTMLSelectElement>('Show').options];
    expect(offered.map((option) => option.text)).toEqual(['Everything', 'Logs']);
  });
});

/** `waiting` with no line logged: a run that called the outside and logged nothing. */
const silent = waiting.filter(({ kind }) => kind !== 'log');
const clearButton = () => screen.getByRole('button', { name: 'Clear' });
const later = 10;

describe('Logs with nothing to list', () => {
  it('says no logs yet of a run that called the outside and logged nothing, and offers no Clear', () => {
    paneled(panel, silent);
    expect(text()).toContain('No logs yet');
    expect(clearButton().hasAttribute('disabled')).toBe(true);
  });
});

describe('Clear', () => {
  it('hides the lines so far, and lists what comes after', () => {
    const { view, tell, report } = paneled(panel, withStatements.slice(0, -1));
    fireEvent.click(clearButton());
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(report()?.count).toBe(0);
    expect(text()).toContain('Cleared. What comes next is listed here.');
    expect(clearButton().hasAttribute('disabled')).toBe(true);
    // Nothing held is deleted: the view still has every line.
    expect(view.get().logs).toHaveLength(lines);
    act(() => {
      tell(statement(later, later, { title: 'select 2', result: '1 row read' }));
    });
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toContain('select 2');
    expect(report()?.count).toBe(1);
    expect(clearButton().hasAttribute('disabled')).toBe(false);
  });

  it('says the filter matches none where lines came after it that the filter leaves out', () => {
    const { tell } = paneled(panel, withStatements.slice(0, -1));
    fireEvent.click(clearButton());
    act(() => {
      tell(statement(later, later, { title: 'select 2', result: '1 row read' }));
    });
    fireEvent.change(screen.getByLabelText(FILTER), { target: { value: 'no such words' } });
    expect(text()).toContain('No line matches this filter.');
    expect(text()).not.toContain('Cleared');
  });

  it('keeps a kind chosen while its lines are hidden', () => {
    paneled(panel, withStatements);
    show('Statements');
    fireEvent.click(clearButton());
    expect(screen.getByLabelText<HTMLSelectElement>('Show').selectedOptions[0]?.text).toBe(
      'Statements',
    );
  });
});

describe("a line's fields", () => {
  it('writes a text of a field as the Decimal or the time the record says it is', () => {
    paneled(panel, [
      ...waiting,
      line('charged', `{"at":"${logged}","lines":[{"price":"42.4"}],"to":"omid","total":"84.8"}`, [
        { name: 'total', value: { kind: 'decimal', text: '84.8' } },
        { name: 'at', value: { kind: 'time', at: Date.parse(logged) } },
        { name: 'to', value: 'omid' },
        {
          name: 'lines',
          value: {
            kind: 'array',
            length: 1,
            items: [
              {
                kind: 'struct',
                type: 'Line',
                fields: [{ name: 'price', value: { kind: 'decimal', text: '42.4' } }],
              },
            ],
          },
        },
      ]),
    ]);
    expect(text()).toContain(
      'at=2026-12-29 10:00   lines=[{price: 42.4}]   to="omid"   total=84.8',
    );
    // The line is found by what is written, not by its JSON.
    fireEvent.change(screen.getByLabelText(FILTER), { target: { value: '10:00' } });
    expect(text()).toContain('charged');
    expect(text()).not.toContain('asked for approval');
  });

  it('writes what was logged where a type writes its JSON its own way, never what it was given', () => {
    const card: RecordedField = { name: 'card', value: '4111-1111' };
    const payment: RecordedValue = {
      kind: 'struct',
      type: 'Payment',
      fields: [
        { name: 'id', value: 'p1' },
        card,
        { name: 'paid', value: { kind: 'decimal', text: '9.5' } },
      ],
    };
    paneled(panel, [
      ...waiting,
      // A `toJson` of its own masks the card, and writes what was paid in cents.
      line('whole', '{"card":"****","id":"p1","paid":"950"}', payment.fields),
      line('nested', '{"payment":{"card":"****","id":"p1","paid":"950"}}', [
        { name: 'payment', value: payment },
      ]),
    ]);
    expect(text()).toContain('card="****"   id="p1"   paid="950"');
    expect(text()).toContain('payment={card: "****", id: "p1", paid: "950"}');
    expect(text()).not.toContain('4111');
    fireEvent.change(screen.getByLabelText(FILTER), { target: { value: '4111' } });
    expect(text()).not.toContain('whole');
  });
});
