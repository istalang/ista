/**
 * The executable's side runs are bounded by the worker they run in (worker-runner.ts), as its users
 * meet it: a constant's call keeping what fuel doesn't price (§14, *Budgets*) is an error at the
 * call, the toolchain alive and the constant after it computed on a fresh runner, and so is a
 * dependency's manifest doing so. The built `ista`, a process of its own: only the executable
 * composes the worker-backed runner, and a run past its limit would take a test's process with it
 * otherwise.
 */

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { istaProcess } from '../../../../test/built-modules.test-kit.ts';
import { tempProject } from '../../../../test/project.test-kit.ts';
import { longTestTimeout } from '../../../../test/timeouts.ts';
import { heapOverrunMessage } from '../../../foundation/language/failure-messages.ts';

/** A function's body keeping ever more of what costs fuel a unit or less whatever its size. */
const keeping = {
  // A joined string is a rope until something reads it, which then writes it out whole: 1 MB a turn.
  'a long joined string, read': [
    '  let s = "ab"',
    '  for _ in 0..19: s = s + s',
    '  let all: Array<String> = []',
    '  while true:',
    '    const t = s + "x"',
    '    const read = t.startsWith("a")',
    '    all.push(t)',
  ],
  'Ints of 125 KB': [
    '  let big = 2',
    '  for _ in 0..20: big = big * big',
    '  let all: Array<Int> = []',
    '  while true:',
    '    all.push(big + all.length())',
  ],
  // Sixteen megabytes each: a few turns, far inside any stretch of fuel, pass the limit.
  'Ints of 16 MB, made in a burst': [
    '  let big = 2',
    '  for _ in 0..27: big = big * big',
    '  let all: Array<Int> = []',
    '  while true:',
    '    all.push(big + all.length())',
  ],
} as const;

describe('a constant whose call keeps what fuel does not price', {
  timeout: longTestTimeout,
}, () => {
  it.each(Object.entries(keeping))(
    '%s: is an error at the call (5970), the next constant computed',
    (_what, body) => {
      const root = tempProject({
        'main.ista': [
          'fn hoarded() -> Int:',
          ...body,
          '  0',
          'const kept = hoarded()',
          'fn six() -> Int: 2 * 3',
          'const after = six()',
          'fn main(): none',
          '',
        ].join('\n'),
      });
      const { code, out } = istaProcess(root, 'check', 'main.ista');
      expect(out).toContain('error 5970: This call panicked');
      expect(out).toContain(heapOverrunMessage);
      // Nothing else: `after`'s call ran, on a runner started after the first one's death.
      expect(out).toContain('1 error, 0 warnings.');
      expect(code).toBe(1);
    },
  );

  it("is an error at a dependency's manifest, through `check` and `vendor`", () => {
    const manifest = (name: readonly string[], ...links: readonly string[]) =>
      [
        "from '/std/package' import Package, Source",
        ...name,
        'const package = Package:',
        '  name: name()',
        '  version: "1.0.0"',
        '  ista: "*"',
        '  license: "MIT"',
        ...links,
        '',
      ].join('\n');
    const root = tempProject({
      'package.ista': manifest(
        ['fn name() -> String: "github.com/acme/app"'],
        '  links:',
        '    "/lib/dep": Source.Path("./dep")',
      ),
      'dep/package.ista': manifest(['fn name() -> String: "github.com/acme/dep"']),
      'main.ista': 'fn main(): none\n',
    });
    expect(istaProcess(root, 'vendor').code).toBe(0);
    const hoarding = manifest(['fn name() -> String:', ...keeping['Ints of 125 KB'], '  ""']);
    writeFileSync(join(root, 'dep/package.ista'), hoarding);
    const check = istaProcess(root, 'check');
    expect(check.code).toBe(1);
    expect(check.out).toContain('The manifest of /lib/dep: This call panicked');
    expect(check.out).toContain(heapOverrunMessage);
    const vendor = istaProcess(root, 'vendor');
    expect(vendor.code).toBe(1);
    expect(vendor.err).toContain('error 5970');
  });
});
