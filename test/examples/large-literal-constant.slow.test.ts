/**
 * A constant may be a large table written out (§5.1): every value the build computes is run, so a
 * literal's run must fit the memory a build's runner has. Run as users run it, since only the
 * built command's runner, a worker, has a memory limit.
 */

import { describe, expect, it } from 'vitest';
import { istaProcess } from '../built-modules.test-kit.ts';
import { tempProject } from '../project.test-kit.ts';
import { longTestTimeout } from '../timeouts.ts';

const entries = 12_000;

describe('a constant written as a literal of many items', { timeout: longTestTimeout }, () => {
  it(`checks an array of ${entries} Ints`, () => {
    const items = Array.from({ length: entries }, (_, at) => at).join(', ');
    const root = tempProject({ 'main.ista': `const table: Array<Int> = [${items}]\n` });
    const { code, out, err } = istaProcess(root, 'check', 'main.ista');
    // What it said is asserted only to show it where the code is not 0.
    expect({ code, said: (out + err).slice(0, 120) }).toEqual({
      code: 0,
      said: expect.any(String),
    });
  });
});
