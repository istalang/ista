/** The panels' tabs of the main area (main/main-tabs.ts): opened, closed, and which is in front. */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  type MainTabs,
  noTabs,
  type PanelTab,
  tabClosed,
  tabId,
  tabInFront,
  tabShown,
} from './main-tabs.ts';

const a = { key: 'db/database', item: 'shop' };
const b = { key: 'db/database', item: 'audit' };

interface Walked {
  readonly held: MainTabs;
  readonly looked: number;
}

interface Step {
  readonly what: 'show' | 'close' | 'look';
  readonly at: PanelTab;
}

const step: fc.Arbitrary<Step> = fc.record({
  what: fc.constantFrom('show', 'close', 'look'),
  at: fc.record({ key: fc.constantFrom('p', 'q'), item: fc.constantFrom(1, 2, 3) }),
});

/** What a person's step leaves: a tab shown, a tab closed, or a file looked at. */
const walked = ({ held, looked }: Walked, { what, at }: Step): Walked => {
  if (what === 'show') {
    return { held: tabShown(held, at, looked), looked };
  }
  return what === 'close'
    ? { held: tabClosed(held, tabId(at)), looked }
    : { held, looked: looked + 1 };
};

describe("the panels' tabs", () => {
  it('are one per panel and item, an item opened again shown where it is', () => {
    const both = tabShown(tabShown(noTabs, a, 0), b, 0);
    expect(both.tabs).toEqual([a, b]);
    const again = tabShown(both, { ...a }, 0);
    expect(again.tabs).toEqual([a, b]);
    expect(tabInFront(again, 0)).toEqual(a);
  });

  it('are behind the code once a file was looked at since, with nothing told to them', () => {
    const shown = tabShown(noTabs, a, 4);
    expect(tabInFront(shown, 4)).toEqual(a);
    expect(tabInFront(shown, 5)).toBeUndefined();
    expect(tabInFront(tabShown(shown, a, 5), 5)).toEqual(a);
  });

  it('give their place, closed in front, to the one beside: the next, else the one before', () => {
    const three = [a, b, { key: 'notes/notes', item: undefined }].reduce(
      (held, tab) => tabShown(held, tab, 0),
      noTabs,
    );
    const middle = tabShown(three, b, 0);
    expect(tabInFront(tabClosed(middle, tabId(b)), 0)?.key).toBe('notes/notes');
    const last = tabClosed(three, tabId({ key: 'notes/notes', item: undefined }));
    expect(tabInFront(last, 0)).toEqual(b);
    expect(tabInFront(tabClosed(tabShown(noTabs, a, 0), tabId(a)), 0)).toBeUndefined();
  });

  it('hold each tab once, and bring none in front by a file looked at or a close behind the code', () => {
    fc.assert(
      fc.property(fc.array(step, { maxLength: 30 }), (steps) => {
        let at: Walked = { held: noTabs, looked: 0 };
        for (const each of steps) {
          const wasBehind = tabInFront(at.held, at.looked) === undefined;
          at = walked(at, each);
          const ids = at.held.tabs.map(tabId);
          const front = tabInFront(at.held, at.looked);
          expect(new Set(ids).size).toBe(ids.length);
          expect(front === undefined || ids.includes(tabId(front))).toBe(true);
          // Only a tab shown comes in front.
          expect(front === undefined || each.what === 'show' || !wasBehind).toBe(true);
          expect(each.what === 'look' && front !== undefined).toBe(false);
        }
      }),
    );
  });
});
