/** The panels listed, each at the place it says (panels-placed.ts), and where `open` leads. */

import type { PanelPlace, Viewed } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import type { PanelShown } from './panels-listed.ts';
import { panelsPlaced, standingOf } from './panels-placed.ts';

const own = (key: string, place: PanelPlace): PanelShown => ({
  kind: 'own',
  key,
  title: key,
  place,
  panel: { default: () => null },
});
const plugged = (id: string, place: PanelPlace): PanelShown => ({
  kind: 'plugged',
  key: `db/${id}`,
  title: id,
  place,
  standIn: 'db',
  from: 'acme-db',
});

const listed = [
  own('files', { at: 'side', icon: 'files' }),
  own('timeline', { at: 'bottom' }),
  own('calls', { at: 'side', icon: 'calls' }),
  own('answer', { at: 'side', under: 'calls' }),
  plugged('list', { at: 'side', under: 'files' }),
  plugged('rows', { at: 'side', under: 'list' }),
  plugged('side', { at: 'side', icon: 'database' }),
  plugged('inner', { at: 'side', under: 'side' }),
  plugged('database', { at: 'main' }),
  plugged('statements', { at: 'bottom' }),
];
const standIns = new Map([
  [
    'db',
    {
      panels: ['list', 'rows', 'side', 'inner', 'database', 'statements'].map((id) => ({ id })),
    },
  ],
]) as unknown as Viewed['standIns'];

const keys = (panels: readonly PanelShown[]) => panels.map(({ key }) => key);

describe('the panels placed', () => {
  const placed = panelsPlaced(listed, standIns);

  it('are side panels in the order listed, each with the sections that named it', () => {
    expect(
      placed.sides.map(({ panel, icon, sections }) => [panel.key, icon, keys(sections)]),
    ).toEqual([
      ['files', 'files', ['db/list']],
      ['calls', 'calls', ['answer']],
      ['db/side', 'database', ['db/inner']],
      ['db/rows', 'box', []],
    ]);
  });

  it("read a section's `under` as a panel is named: the plug-in's own first, else the page's", () => {
    expect(standingOf(placed, 'db/inner')).toEqual({
      at: 'side',
      side: 'db/side',
      section: 'db/inner',
    });
    expect(standingOf(placed, 'db/list')).toEqual({
      at: 'side',
      side: 'files',
      section: 'db/list',
    });
  });

  it('let a section under a section stand on its own, and say so', () => {
    expect(placed.strays).toHaveLength(1);
    expect(placed.strays[0]).toContain('rows asked to stand under “list”');
    expect(standingOf(placed, 'db/rows')).toEqual({
      at: 'side',
      side: 'db/rows',
      section: undefined,
    });
  });

  it('are tabs of the bottom and of the main area, the frame’s own first', () => {
    expect(keys(placed.bottom)).toEqual(['timeline', 'db/statements']);
    expect(keys(placed.main)).toEqual(['db/database']);
    expect(standingOf(placed, 'timeline')).toEqual({ at: 'bottom' });
    expect(standingOf(placed, 'db/database')).toEqual({ at: 'main' });
    expect(standingOf(placed, 'gone')).toBeUndefined();
  });
});
