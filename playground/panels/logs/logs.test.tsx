/**
 * @vitest-environment happy-dom
 *
 * Logs over a scripted session: what the code and the stand-ins wrote, by level and by text.
 */

import type { EventBody, RecordedField, RecordedValue } from '@istalang/ista/playground';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ended, ready, waiting } from '../testing/leave.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { logsReport } from './lines-logged.ts';
import { Logs } from './logs.tsx';

afterEach(cleanup);

const panel = { default: Logs, report: logsReport };
const text = () => document.body.textContent ?? '';
const warn = /^Warn/u;
/** The instant a line's time field holds, as its JSON says it. */
const logged = '2026-12-29T10:00:00.000Z';

/** A line a stand-in logged with `fields`, its call `given` them. */
const line = (words: string, fields: string, given: readonly RecordedField[]): EventBody => ({
  kind: 'log',
  level: 'info',
  text: words,
  fields,
  recorded: { kind: 'struct', type: '', fields: given },
  by: { standIn: 'mail' },
  at: 0,
  where: { before: 0 },
  site: undefined,
});

describe('Logs', () => {
  it('has nothing before anything ran', () => {
    const { report } = paneled(panel, ready);
    expect(text()).toContain('Nothing logged');
    expect(report()?.count).toBe(0);
  });

  it('lists each line with its fields and who wrote it, a stand-in too', () => {
    const { report } = paneled(panel, waiting);
    expect(text()).toContain('asked for approval');
    expect(text()).toContain('days=3');
    expect(text()).toContain('stand-in mail');
    expect(report()?.count).toBe(2);
  });

  it('shows one level, and the lines holding a text', () => {
    paneled(panel, waiting);
    fireEvent.click(screen.getByRole('radio', { name: warn }));
    expect(text()).not.toContain('asked for approval');
    expect(text()).toContain('mail is slow');
    fireEvent.change(screen.getByLabelText('Filter the lines'), {
      target: { value: 'nothing like it' },
    });
    expect(text()).not.toContain('mail is slow');
  });

  it("counts what the selection covers, a stand-in's line being of no context", () => {
    const { report, view } = paneled(panel, waiting);
    view.select({ context: 'welcome' });
    expect(report()).toMatchObject({ count: 0, elsewhere: 1 });
  });

  it('keeps the lines after the run ended', () => {
    paneled(panel, ended.finished);
    expect(text()).toContain('Ended');
    expect(text()).toContain('asked for approval');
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
    fireEvent.change(screen.getByLabelText('Filter the lines'), { target: { value: '10:00' } });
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
    fireEvent.change(screen.getByLabelText('Filter the lines'), { target: { value: '4111' } });
    expect(text()).not.toContain('whole');
  });
});
