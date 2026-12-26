/**
 * An operator chain as long as generated code writes one (B948): `a + b + c …` nests on its left as
 * deep as it is long, and no phase may hold the host's stack that deep.
 */

import { expect, it } from 'vitest';
import { programRunning } from '../../../../../../test/main-programs.test-kit.ts';
import { startToEnd, testRuntime } from '../../../../../runtime/runtime.test-kit.ts';
import { compiledEncoded } from '../../../../compile.test-kit.ts';

const terms = 600;

it(`runs a sum of ${String(terms)} calls`, async () => {
  const program = programRunning(
    'Int',
    Array.from({ length: terms }, () => 'one()').join(' + '),
    'fn one() -> Int: 1',
  );
  expect(await startToEnd(testRuntime(), compiledEncoded(program))).toEqual({
    kind: 'finished',
    outcome: String(terms),
  });
});
