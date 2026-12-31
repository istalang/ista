import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { documentAddresses } from './document-addresses.ts';

const dots = /^\.+$/u;
/** A name a folder or a file may have, with what an address would read otherwise among it. */
const part = fc.stringMatching(/^[A-Za-z0-9 _%#?.-]{1,8}$/u).filter((each) => !dots.test(each));

describe('a project’s files as documents', () => {
  it('a file is found again from its document, whatever its name and its root’s hold', () => {
    fc.assert(
      fc.property(
        fc.array(part, { minLength: 1, maxLength: 3 }),
        fc.array(part, { minLength: 1, maxLength: 3 }),
        fc.nat({ max: 2 }),
        (root, file, ups) => {
          const { documentOf, fileOf } = documentAddresses(
            `file:///${root.map(encodeURIComponent).join('/')}`,
          );
          const path = [...Array.from({ length: Math.min(ups, root.length) }, () => '..'), ...file];
          // A way up and down again into the root is the same file by a longer name.
          fc.pre(ups === 0 || file[0] !== root.at(-Math.min(ups, root.length)));
          expect(fileOf(documentOf(path.join('/')))).toBe(path.join('/'));
        },
      ),
    );
  });

  it('a std module’s document is its file both ways', () => {
    const { documentOf, fileOf } = documentAddresses('file:///play');
    expect(documentOf('std:time.ista')).toBe('std:time.ista');
    expect(fileOf('std:time.ista')).toBe('std:time.ista');
  });

  it('a file outside the root is named from the root', () => {
    const { documentOf, fileOf } = documentAddresses('file:///play');
    expect(documentOf('../library/a.ista')).toBe('file:///library/a.ista');
    expect(fileOf('file:///library/a.ista')).toBe('../library/a.ista');
    expect(fileOf('file:///play/Sub/a.ista')).toBe('Sub/a.ista');
  });
});
