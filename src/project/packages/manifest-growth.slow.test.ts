/**
 * A manifest building without end is stopped by its fuel on the budget users run on (§13.2, §14,
 * *Budgets*): the default of a side program's runner, fifty times the tests' own, where what a
 * unit of fuel stands for decides whether the run ends as an error or exhausts the host's memory.
 * In the slow tier: each run spends the whole default.
 */

import { expect, it } from 'vitest';
import { tempProject } from '../../../test/project.test-kit.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { diagnoseModule } from '../../compiler/compile.ts';
import { codesIn } from '../../foundation/diagnostics/diagnostic.test-kit.ts';
import { sideProgramRunner } from '../../runtime/host/side-program.ts';
import { stdNatives } from '../../stdlib/natives.ts';
import { rootManifest } from '../package-root.ts';
import { readManifest } from './manifests.ts';

const growing: readonly (readonly [string, readonly string[]])[] = [
  ['a map taking an entry each turn', ['  let all: Map<Int, Int> = [:]', '  all[n] = n']],
  [
    'an array taking a map of a thousand entries each turn',
    ['  let all: Array<Map<Int, Int>> = []', '  all.push([...base, 1: n])'],
  ],
  [
    'an array taking an empty value each turn',
    ['  let all: Array<Array<Int>> = []', '  all.push([])'],
  ],
];

it.each(growing)(
  '%s runs out of fuel (5972)',
  { timeout: longTestTimeout },
  (_what, [held, turn]) => {
    const text = [
      "from '/std/package' import Package",
      'fn name() -> String:',
      '  let base: Map<Int, Int> = [:]',
      '  for key in 0..1000: base[key] = key',
      held,
      '  let n = 0',
      '  while true:',
      `  ${turn}`,
      '    n = n + 1',
      '  ""',
      'const package = Package:',
      '  name: name()',
      '  version: "1.0.0"',
      '  ista: "*"',
      '  license: "MIT"',
      '',
    ].join('\n');
    const read = readManifest(tempProject({ 'package.ista': text }), {
      sideRunner: sideProgramRunner(stdNatives),
    });
    const diagnostics =
      read.kind === 'invalid' ? diagnoseModule(read.program, rootManifest).diagnostics : [];
    expect(codesIn(diagnostics)).toEqual([5972]);
  },
);
