/**
 * What the tests of the statement record through a session share: a session closed once its test
 * ended, and a value and a frame's variables as a test compares them.
 */

import type { RecordedField, RecordedValue } from '../../protocol/record/record-protocol.ts';
import { sessionTest } from '../session.test-kit.ts';

/**
 * `sessionTest`, each session it makes closed after the test that made it: `afterEach` is the
 * test runner's own hook, passed in, so this kit, which leaves the package (testing/run-kits.test-kit.ts),
 * imports no test runner.
 */
export function closedAfterEach(afterEach: (done: () => void) => void): typeof sessionTest {
  const closing: (() => void)[] = [];
  afterEach(() => {
    for (const close of closing.splice(0)) {
      close();
    }
  });
  return (...given) => {
    const test = sessionTest(...given);
    closing.push(test.close);
    return test;
  };
}

export const int = (value: number): RecordedValue => ({ kind: 'int', text: String(value) });

/** `variables` by name. */
export const named = (variables: readonly RecordedField[]): Record<string, RecordedValue> =>
  Object.fromEntries(variables.map(({ name, value }) => [name, value]));
