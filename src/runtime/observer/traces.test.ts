/** A trace's lines, read back as they were written. */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { locationText } from '../../foundation/text/locations.ts';
import { frameLine, traceLines } from './traces.ts';

/** A name as a build gives a function or a module: one line, no ` (` in it, no space at its ends. */
const named = fc
  .string({ minLength: 1, unit: 'grapheme' })
  .map((text) => text.replaceAll('\n', ' ').replaceAll(' (', '(').trim())
  .filter((text) => text !== '');

/** A module, and what a site in it says of whose it is: a linked package's alone says `library`. */
const owned = fc.oneof(
  named.map((name) => ({ module: `/pkg/${name}`, whose: 'author' as const })),
  named.map((name) => ({ module: `/std/${name}`, whose: 'std' as const })),
  named.map((name) => ({ module: `/lib/${name}`, whose: 'library' as const })),
  // An unsaved buffer's, which no path names.
  named.map((name) => ({ module: `untitled:${name}`, whose: 'author' as const })),
);

const frame = fc
  .record({ function: named, owned, line: fc.nat(), column: fc.nat() })
  .map(({ owned: module, ...place }) => ({ ...place, ...module }));

describe('a trace', () => {
  it('reads back each frame it wrote, innermost first, whatever its names hold, a library saying so', () => {
    fc.assert(
      fc.property(fc.array(frame), (frames) => {
        const trace = frames
          .map((site) =>
            frameLine(
              site.function,
              locationText(site.module, { line: site.line, column: site.column }),
            ),
          )
          .join('\n');
        expect(traceLines(trace)).toEqual(
          frames.map((site) => ({
            kind: 'frame',
            site: { ...site, line: site.line + 1, column: site.column + 1 },
          })),
        );
      }),
    );
  });

  it('keeps as its text a line that names no source line', () => {
    expect(traceLines(`${frameLine('main', '/pkg/main')}\nat a host's own`)).toEqual([
      { kind: 'text', text: 'at main (/pkg/main)' },
      { kind: 'text', text: "at a host's own" },
    ]);
  });
});
