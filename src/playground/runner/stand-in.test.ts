/**
 * A host module's `playground` export as a runner reads it (stand-in.ts): data its module gave,
 * so each thing wrong with it is a problem naming the module, never a throw.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { standInOf } from './stand-in.ts';

const from = { host: '/pkg/host/mail.ts', url: 'file:///project/host/mail.ts' };

describe("a host module's playground export", () => {
  it('is listed with its panels, each page resolved against its module', () => {
    const exported = {
      id: 'mail',
      summary: 'Mail it would have sent',
      connect: () => undefined,
      panels: [
        { id: 'outbox', title: 'Outbox', page: './outbox-panel.ts' },
        { id: 'held', title: 'Held', page: '../panels/held.ts' },
      ],
    };
    const read = standInOf(from, exported);
    expect(read).toEqual({
      part: exported,
      listed: {
        id: 'mail',
        host: from.host,
        summary: 'Mail it would have sent',
        panels: [
          { id: 'outbox', title: 'Outbox', page: 'file:///project/host/outbox-panel.ts' },
          { id: 'held', title: 'Held', page: 'file:///project/panels/held.ts' },
        ],
      },
    });
  });

  it('needs an id alone: no summary, no connect and no panel', () => {
    expect(standInOf(from, { id: 'mail' })).toMatchObject({
      listed: { id: 'mail', summary: undefined, panels: [] },
    });
  });

  it.each([
    [null, "isn't an object"],
    ['mail', "isn't an object"],
    [{}, 'has no id'],
    [{ id: '' }, 'has no id'],
    [{ id: 7 }, 'has no id'],
    [{ id: 'mail', summary: 7 }, 'has a summary that is no text'],
    [{ id: 'mail', connect: 'now' }, 'has a connect that is no function'],
    [{ id: 'mail', panels: {} }, 'lists a panel without an id, a title and a page'],
    [
      { id: 'mail', panels: [{ id: 'outbox', title: 'Outbox' }] },
      'lists a panel without an id, a title and a page',
    ],
  ])('that is %j is a problem naming its module', (exported, what) => {
    expect(standInOf(from, exported)).toEqual({
      problem: `/pkg/host/mail.ts: its playground export ${what}.`,
    });
  });

  it('is read without a throw, whatever a module exported', () => {
    fc.assert(
      fc.property(fc.anything(), (exported) => {
        const read = standInOf(from, exported);
        const told = 'problem' in read ? read.problem : `${read.listed.host}: ${read.listed.id}`;
        expect(told.startsWith(`${from.host}: `)).toBe(true);
      }),
    );
  });
});
