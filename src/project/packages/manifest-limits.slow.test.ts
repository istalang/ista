/**
 * A manifest whose call never ends is an error on the file once a run's limit is met (§13.2, §14),
 * never a command left hanging. In the slow tier: an array doubled without end meets a value's
 * size limit before its fuel, which takes seconds.
 */

import { expect, it } from 'vitest';
import { tempProject } from '../../../test/project.test-kit.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { diagnoseModule } from '../../compiler/compile.ts';
import { codesIn } from '../../foundation/diagnostics/diagnostic.test-kit.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import { rootManifest } from '../package-root.ts';
import { readManifest } from './manifests.ts';

const doubling = [
  "from '/std/package' import Package",
  'fn grown() -> String:',
  '  let parts = ["github.com/acme/app"]',
  '  while true:',
  '    parts = [...parts, ...parts]',
  '  parts[0]',
  'const package = Package:',
  '  name: grown()',
  '  version: "1.0.0"',
  '  ista: "*"',
  '  license: "MIT"',
  '',
].join('\n');

it('a manifest doubling an array without end stops at its limit, an error at the manifest', {
  timeout: longTestTimeout,
}, () => {
  const read = readManifest(tempProject({ 'package.ista': doubling }), {
    sideRunner: testSideRunner,
  });
  const diagnostics =
    read.kind === 'invalid' ? diagnoseModule(read.program, rootManifest).diagnostics : [];
  // Whichever limit the run meets first: a value's size, a panic (5970), or its fuel (5972).
  expect(codesIn(diagnostics)).toEqual([expect.toBeOneOf([5970, 5972])]);
});
