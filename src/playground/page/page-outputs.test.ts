/** The page's outputs (page-outputs.ts): what a build writes is what `ista dev` reads. */

import { expect, it } from 'vitest';
import { type PageOutputs, readPageOutputs, writtenPageOutputs } from './page-outputs.ts';

it("reads back what a page's build wrote, each file in its format", () => {
  const outputs: PageOutputs = {
    imports: { react: './react.js', '@istalang/ista/playground/kit': './kit.js' },
    sharedExports: { react: ['createElement', 'useState'] },
    classes: ['flex', 'gap-2', 'hover:underline'],
    styles: '@import "tailwindcss";\n@theme { --color-ink: #111; }',
  };
  const written = writtenPageOutputs(outputs);
  expect(written).toEqual({
    'importmap.json': JSON.stringify({ imports: outputs.imports }),
    'react-exports.json': JSON.stringify(outputs.sharedExports),
    'classes.txt': 'flex\ngap-2\nhover:underline',
    'styles.css': outputs.styles,
  });
  expect(readPageOutputs((file) => written[file] ?? '')).toEqual(outputs);
  const empty = { imports: {}, sharedExports: {}, classes: [], styles: '' };
  const writtenEmpty = writtenPageOutputs(empty);
  expect(readPageOutputs((file) => writtenEmpty[file] ?? '')).toEqual(empty);
});
