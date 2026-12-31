/** The tabs over the code: what looking, keeping, closing and renaming leave open and shown. */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { filesOf, type OpenFiles, type OpenTab, openFiles, tabId } from './open-files.ts';

/** The tabs as they read: a preview between `~`, a panel `key@item`, the one in front between brackets. */
const read = (open: OpenFiles): string => {
  const { tabs, front } = open.get();
  const words = (tab: OpenTab) => {
    if (tab.kind === 'panel') {
      return `${tab.key}@${String(tab.item)}`;
    }
    return tab.isPreview ? `~${tab.file}~` : tab.file;
  };
  return tabs.map((tab) => (tabId(tab) === front ? `[${words(tab)}]` : words(tab))).join(' ');
};

describe('the files open', () => {
  it('show a file looked at in the one preview tab, which the next takes', () => {
    const open = openFiles('main');
    open.look('a');
    expect(read(open)).toBe('main [~a~]');
    open.look('b');
    expect(read(open)).toBe('main [~b~]');
    open.look('main');
    expect(read(open)).toBe('[main] ~b~');
  });

  it('keep a file edited or pressed twice, and the next looked at opens beside it', () => {
    const open = openFiles('main');
    open.look('a');
    open.keep('a');
    open.look('b');
    expect(read(open)).toBe('main a [~b~]');
  });

  it('show the tab beside the one closed, the next first', () => {
    const open = openFiles('main');
    open.look('a');
    open.keep('a');
    open.look('b');
    open.look('a');
    open.close('a');
    expect(read(open)).toBe('main [~b~]');
    open.close('b');
    expect(read(open)).toBe('[main]');
    open.close('main');
    expect(open.get()).toEqual({ tabs: [], front: undefined, shown: undefined });
  });

  it('show a file led to in front as one looked at, where no panel is in front', () => {
    const open = openFiles('main');
    open.look('a');
    open.lead('b');
    expect(read(open)).toBe('main [~b~]');
    expect(open.get().shown).toBe('b');
  });

  it('leave what is shown where another is closed', () => {
    const open = openFiles('main');
    open.look('a');
    open.close('main');
    expect(read(open)).toBe('[~a~]');
  });

  it('follow a file renamed, its tab where it was', () => {
    const open = openFiles('main');
    open.look('old/a');
    open.keep('old/a');
    open.look('b');
    open.look('old/a');
    open.rename((file) => file.replace('old/', 'new/'));
    expect(read(open)).toBe('main [new/a] ~b~');
  });
});

describe('the panels open among the files', () => {
  it('are one tab per panel and item, in the order opened, one opened again shown where it is', () => {
    const open = openFiles('main');
    open.showPanel('db', 'shop');
    open.look('a');
    open.showPanel('db', 'audit');
    expect(read(open)).toBe('main db@shop ~a~ [db@audit]');
    open.showPanel('db', 'shop');
    expect(read(open)).toBe('main [db@shop] ~a~ db@audit');
  });

  it('stay in front while the code is led from file to file under them, until a person looks at one', () => {
    const open = openFiles('main');
    open.showPanel('db', 1);
    open.lead('a');
    expect(read(open)).toBe('main [db@1] ~a~');
    expect(open.get().shown).toBe('a');
    open.look('a');
    expect(read(open)).toBe('main db@1 [~a~]');
  });

  it("close by the files' rule: the tab beside comes in front, whatever it is", () => {
    const open = openFiles('main');
    open.showPanel('db', 1);
    open.showPanel('db', 2);
    open.closeTab(tabId({ kind: 'panel', key: 'db', item: 2 }));
    expect(read(open)).toBe('main [db@1]');
    open.closeTab(tabId({ kind: 'panel', key: 'db', item: 1 }));
    expect(read(open)).toBe('[main]');
  });

  it('take the front from the last file closed, which the editor shows no more', () => {
    const open = openFiles('main');
    open.showPanel('db', 1);
    open.look('main');
    open.close('main');
    expect(read(open)).toBe('[db@1]');
    expect(open.get().shown).toBeUndefined();
  });

  it('leave the editor on a file as the one under a panel is closed', () => {
    const open = openFiles('main');
    open.look('a');
    open.showPanel('db', 1);
    open.close('a');
    expect(read(open)).toBe('main [db@1]');
    expect(open.get().shown).toBe('main');
  });

  it('go with every other tab as another program takes the page', () => {
    const open = openFiles('main');
    open.showPanel('db', 1);
    open.only('other');
    expect(read(open)).toBe('[other]');
  });
});

describe('the tabs, whatever is done to them', () => {
  const file = fc.constantFrom('a', 'b', 'c');
  const item = fc.constantFrom(1, 2);
  const step = fc.oneof(
    fc.tuple(fc.constantFrom('look', 'lead', 'keep', 'close', 'only'), file),
    fc.tuple(fc.constant('showPanel' as const), item),
    fc.tuple(fc.constant('closePanel' as const), item),
  );
  const done = (open: OpenFiles, [what, which]: readonly [string, string | number]) => {
    if (what === 'showPanel') {
      open.showPanel('db', which);
    } else if (what === 'closePanel') {
      open.closeTab(tabId({ kind: 'panel', key: 'db', item: which }));
    } else {
      open[what as 'look'](String(which));
    }
  };

  it('hold each once, one of them in front, one preview at most, the editor on a file that is open', () => {
    fc.assert(
      fc.property(fc.array(step, { maxLength: 30 }), (steps) => {
        const open = openFiles();
        for (const each of steps) {
          done(open, each);
          const { tabs, front, shown } = open.get();
          const ids = tabs.map(tabId);
          const files = filesOf(tabs);
          expect(new Set(ids).size).toBe(ids.length);
          expect(files.filter(({ isPreview }) => isPreview).length).toBeLessThanOrEqual(1);
          // With a tab there is one in front, with a file the editor shows one, and never else.
          expect(front === undefined ? ids : [front]).toEqual(ids.filter((id) => id === front));
          expect(files.filter(({ file: name }) => name === shown).length).toBe(
            files.length > 0 ? 1 : 0,
          );
          expect(shown === undefined).toBe(files.length === 0);
          expect(
            front === `file:${shown}` || front?.startsWith('panel:') || front === undefined,
          ).toBe(true);
        }
      }),
    );
  });
});
