/**
 * The code following what the page looks at (code-followed.ts): the file of a line gone to or
 * stood on is opened, and where the program stands nowhere the one it led away from comes back.
 */

import type { View, Viewed } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { mainOpen } from '../places/main/main-open.ts';
import { codeFollowed } from './code-followed.ts';

const file = (path: string, module: string) => ({ path, module });

/** A page's code over a build of three files, whose view a test sets part by part. */
function following({ isTypedIn = false } = {}) {
  let viewed = {
    build: {
      diagnostics: [],
      taken: {
        files: [file('main.ista', 'main'), file('a.ista', 'a'), file('b.ista', 'b')],
        interface: { packages: {} },
      },
    },
    run: { life: 'live', paused: true },
  } as unknown as Viewed;
  const open = mainOpen('main.ista');
  const went: string[] = [];
  const look = codeFollowed({ get: () => viewed } as Pick<View, 'get'>, open, {
    goTo: (path, { line }, focus) => {
      went.push(`${path}:${line}${focus ? ' caret' : ''}`);
    },
    isTypedIn: () => isTypedIn,
  });
  return {
    open,
    went,
    /** The page stands on `line` of `module`, or nowhere. */
    stands: (module?: string, line = 1) =>
      look({
        isRead: true,
        at:
          module === undefined
            ? undefined
            : { module, function: 'main', line, column: 1, whose: 'author' },
      }),
    /** The page looks at another place, whose line is still asked of the record. */
    asks: () => look({ isRead: false, at: undefined }),
    sees: (part: Partial<Viewed>) => {
      viewed = { ...viewed, ...part };
    },
  };
}

describe('the code following the page', () => {
  it('goes where the program stands, once, and leaves the focus where it is', () => {
    const { stands, went } = following();
    stands('a', 3);
    stands('a', 3);
    stands('a', 4);
    expect(went).toEqual(['a.ista:3', 'a.ista:4']);
  });

  it('shows the file it goes to under a panel in front, which only a link takes the front from', () => {
    const { stands, sees, open } = following();
    open.showPanel('db', 1);
    const { front } = open.get();
    stands('a', 3);
    expect(open.get()).toMatchObject({ shown: 'a.ista', front });
    stands();
    expect(open.get()).toMatchObject({ shown: 'main.ista', front });
    sees({ source: { module: 'b', line: 2, column: 1 } });
    stands();
    expect(open.get()).toMatchObject({ shown: 'b.ista', front: 'file:b.ista' });
  });

  it('shows again what it led away from, once the program stands nowhere', () => {
    const { stands, open } = following();
    stands('a');
    stands('b');
    expect(open.get().shown).toBe('b.ista');
    stands();
    expect(open.get().shown).toBe('main.ista');
  });

  it('stays where it is while the line of another place is still asked', () => {
    const { stands, asks, open, went } = following();
    stands('a', 3);
    asks();
    expect(open.get().shown).toBe('a.ista');
    stands('a', 4);
    expect(went).toEqual(['a.ista:3', 'a.ista:4']);
  });

  it('shows again a file only looked at, whose tab the one led to took', () => {
    const { stands, open } = following();
    open.look('b.ista');
    stands('a');
    stands();
    expect(open.get()).toMatchObject({
      shown: 'b.ista',
      tabs: [{ file: 'main.ista' }, { file: 'b.ista' }],
    });
  });

  it('shows no file again that is no more, or that was kept and closed since', () => {
    const { stands, sees, open } = following();
    open.look('gone.ista');
    stands('a');
    sees({});
    stands();
    expect(open.get().shown).toBe('a.ista');
    open.look('b.ista');
    open.keep('b.ista');
    stands('a');
    open.close('b.ista');
    stands();
    expect(open.get().shown).toBe('a.ista');
  });

  it('leaves a file the person opened meanwhile', () => {
    const { stands, open } = following();
    stands('a');
    open.look('b.ista');
    stands();
    expect(open.get().shown).toBe('b.ista');
  });

  it('goes to a link’s line with the caret, and stays in its file', () => {
    const { stands, sees, went, open } = following();
    stands();
    sees({ source: { module: 'a', line: 7, column: 2 } });
    stands();
    expect(went).toEqual(['a.ista:7 caret']);
    stands();
    expect(open.get().shown).toBe('a.ista');
  });

  it('goes nowhere for a line of a file the page cannot name', () => {
    const { stands, went } = following();
    stands('/std/list');
    expect(went).toEqual([]);
  });

  it('takes nobody from the code they type at while the program plays', () => {
    const { stands, sees, went } = following({ isTypedIn: true });
    sees({ run: { life: 'live', paused: false } as Viewed['run'] });
    stands('a');
    expect(went).toEqual([]);
    // Paused, or looked back at, the page leads again.
    sees({ run: { life: 'live', paused: true } as Viewed['run'] });
    stands('a');
    expect(went).toEqual(['a.ista:1']);
  });

  it('leaves a file opened while the program plays, until it is paused or started again', () => {
    const { stands, sees, open } = following();
    const plays = (life: string, paused = false) =>
      sees({ run: { life, paused } as Viewed['run'] });
    plays('live');
    stands('a');
    open.look('b.ista');
    stands();
    stands('a');
    expect(open.get().shown).toBe('b.ista');
    plays('live', true);
    stands('a');
    expect(open.get().shown).toBe('a.ista');
    open.look('b.ista');
    plays('none');
    stands();
    plays('live');
    stands('a');
    expect(open.get().shown).toBe('a.ista');
  });
});
