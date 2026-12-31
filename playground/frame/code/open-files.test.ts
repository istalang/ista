/** The tabs over the code: what looking, keeping, closing and renaming leave open and shown. */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type OpenFiles, openFiles } from './open-files.ts';

/** The tabs as they read: a preview between `~`, the one shown between brackets. */
const read = (open: OpenFiles): string => {
  const { tabs, shown } = open.get();
  return tabs
    .map(({ file, isPreview }) => (isPreview ? `~${file}~` : file))
    .map((words) => (words.replaceAll('~', '') === shown ? `[${words}]` : words))
    .join(' ');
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
    expect(open.get()).toMatchObject({ tabs: [], shown: undefined });
  });

  it('show a file led to as one looked at, without counting it as a look', () => {
    const open = openFiles('main');
    open.look('a');
    const { looked } = open.get();
    open.lead('b');
    expect(read(open)).toBe('main [~b~]');
    expect(open.get().looked).toBe(looked);
    open.look('b');
    expect(open.get().looked).toBe(looked + 1);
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

  it('always show one of their tabs, at most one of them a preview, no file twice', () => {
    const file = fc.constantFrom('a', 'b', 'c', 'd');
    const step = fc.tuple(fc.constantFrom('look', 'keep', 'close', 'only'), file);
    fc.assert(
      fc.property(fc.array(step, { maxLength: 30 }), (steps) => {
        const open = openFiles();
        for (const [what, which] of steps) {
          open[what](which);
          const { tabs, shown } = open.get();
          const files = tabs.map((tab) => tab.file);
          expect(new Set(files).size).toBe(files.length);
          expect(tabs.filter(({ isPreview }) => isPreview).length).toBeLessThanOrEqual(1);
          expect(shown === undefined ? files : [shown]).toEqual(
            shown === undefined ? [] : files.filter((each) => each === shown),
          );
        }
      }),
    );
  });
});
