/**
 * The paths shown, over any choice a person can come to by ticking: what was last said of a path
 * holds for all under it, nothing beside it changes, and one choice is written one way.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  everyPathShown,
  isFunctionShown,
  isPathShown,
  isUnderPath,
  ownCodeShown,
  type PathsShown,
  withPath,
} from './paths-shown.ts';

const part = fc.constantFrom('pkg', 'lib', 'std', 'orm', 'sql', 'main', 'time');
const path = fc.array(part, { minLength: 1, maxLength: 4 }).map((parts) => `/${parts.join('/')}`);
const tick = fc.record({ path, isShown: fc.boolean() });
const ticked = (ticks: readonly { readonly path: string; readonly isShown: boolean }[]) =>
  ticks.reduce<PathsShown>(
    (paths, each) => withPath(paths, each.path, each.isShown),
    ownCodeShown,
  );

describe('the paths shown', () => {
  it('begin with the program’s own code alone', () => {
    expect(isPathShown(ownCodeShown, '/pkg/main')).toBe(true);
    expect(isPathShown(ownCodeShown, '/pkg')).toBe(true);
    expect(isPathShown(ownCodeShown, '/pkgs/main')).toBe(false);
    expect(isPathShown(ownCodeShown, '/lib/orm/sql')).toBe(false);
    expect(isPathShown(ownCodeShown, '/std/time')).toBe(false);
    // What no path names imports as the package's own root does.
    expect(isPathShown(ownCodeShown, 'untitled:1')).toBe(true);
    expect(isPathShown(withPath(ownCodeShown, '/pkg', false), 'untitled:1')).toBe(false);
  });

  it('show a function where its module is shown', () => {
    const paths = withPath(withPath(ownCodeShown, '/lib/orm', true), '/lib/orm/sql', false);
    expect(isFunctionShown(paths, '/lib/orm/schema.Table.insert')).toBe(true);
    expect(isFunctionShown(paths, '/lib/orm/sql.text')).toBe(false);
    expect(isFunctionShown(everyPathShown, '/std/time.delay')).toBe(true);
  });

  it('hold what was last said of a path for all under it, and change nothing beside it', () => {
    fc.assert(
      fc.property(fc.array(tick), tick, path, (before, last, asked) => {
        const was = ticked(before);
        const now = withPath(was, last.path, last.isShown);
        expect(isPathShown(now, asked)).toBe(
          isUnderPath(asked, last.path) ? last.isShown : isPathShown(was, asked),
        );
      }),
    );
  });

  it('write one choice one way: nothing said twice, nothing that what is above it says already', () => {
    fc.assert(
      fc.property(fc.array(tick), tick, (before, again) => {
        const paths = ticked([...before, again]);
        expect(withPath(paths, again.path, again.isShown)).toEqual(paths);
        const said = [...paths.shown, ...paths.hidden];
        expect(new Set(said).size).toBe(said.length);
        for (const each of said) {
          const others = {
            shown: paths.shown.filter((one) => one !== each),
            hidden: paths.hidden.filter((one) => one !== each),
          };
          expect(isPathShown(others, each)).not.toBe(isPathShown(paths, each));
        }
        expect(paths.shown).toEqual(paths.shown.toSorted());
        expect(paths.hidden).toEqual(paths.hidden.toSorted());
      }),
    );
  });
});
