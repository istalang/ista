/**
 * Every example of the documents Ista is learned from does what its fence says. Checking them all
 * was near half the quick tier's wall clock in one file, so it runs in slices, the
 * `documents-<n>.test.ts` beside this module (slices.ts), the documents dealt round them.
 */

import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { checkDocument } from '../src/documentation/index.ts';
import { documentsIn } from './documents.ts';
import { sliceOf } from './slices.ts';
import { longTestTimeout } from './timeouts.ts';

const root = fileURLToPath(new URL('../', import.meta.url));

/** Registers the tests of the documents slice `file` (its `import.meta.url`). */
export function documentsSlice(file: string): void {
  const documents = sliceOf(file).of(documentsIn(root));
  it.each(documents)('the examples of %s check', { timeout: longTestTimeout }, (document) => {
    const refused = checkDocument(join(root, document)).flatMap(({ example, refusal }) =>
      refusal === undefined ? [] : [`${document}:${example.line}: ${refusal}`],
    );
    expect(refused).toEqual([]);
  });
}
