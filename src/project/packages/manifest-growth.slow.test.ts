/**
 * A manifest building without end is stopped by its fuel on the budget users run on (§13.2, §14,
 * *Budgets*): the default of a side program's runner, fifty times the tests' own, where what a
 * unit of fuel stands for decides whether the run ends as an error or exhausts the host's memory:
 * each must end as out of fuel having kept no more than its fuel paid for.
 * In the slow tier: each run spends the whole default.
 */

import process from 'node:process';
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
  // What a native builds: a text of a hundred thousand characters read as fifty thousand arrays.
  [
    'an array taking what a native read of a text each turn',
    ['  let all: Array<Json> = []', '  all.push(read(text))'],
  ],
  [
    'an array taking an empty map a native made each turn',
    ['  let all: Array<Map<Int, Int>> = []', '  all.push(Map.default())'],
  ],
  // A joined string is a rope until a native reads it, which then writes it out whole: what each
  // turn keeps is 1 MB, though the native gives back next to nothing.
  ...(
    [
      ['startsWith', 'const read = t.startsWith("a")'],
      ['includes', 'const read = t.includes("a")'],
      ['iteration left at its first code point', 'for c in t: break'],
    ] as const
  ).map(
    ([reader, reading]) =>
      [
        `an array taking a long joined string read by ${reader} each turn`,
        [
          '  let s = "ab"\n  for _ in 0..19: s = s + s\n  let all: Array<String> = []',
          `  const t = s + "x"\n    ${reading}\n    all.push(t)`,
        ],
      ] as const,
  ),
];

/**
 * The heap a run on the default fuel may grow by: at 16 to 32 bytes a unit
 * (foundation/language/fuel-units.ts) under 1.6 GB, where each of these grew past 3 GB unpriced.
 */
const keptAtMost = 1.6 * 2 ** 30;

it.each(growing)(
  '%s runs out of fuel (5972)',
  { timeout: longTestTimeout },
  (_what, [held, turn]) => {
    const text = [
      "from '/std/package' import Package",
      "from '/std/json' import * as json",
      "from '/std/json' import Json",
      "from '/std/strings' import * as strings",
      'fn read(text: String) -> Json:',
      '  match json.parse<Json>(text):',
      '    case Ok(value): value',
      '    case Err(_): none',
      'fn name() -> String:',
      '  const text = "[" + strings.repeat("[],", 50000) + "[]]"',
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
    const before = process.memoryUsage().heapUsed;
    const read = readManifest(tempProject({ 'package.ista': text }), {
      sideRunner: sideProgramRunner(stdNatives),
    });
    const diagnostics =
      read.kind === 'invalid' ? diagnoseModule(read.program, rootManifest).diagnostics : [];
    expect(codesIn(diagnostics)).toEqual([5972]);
    // Whatever was collected meanwhile, a run that kept what its fuel didn't pay for holds more.
    expect(process.memoryUsage().heapUsed - before).toBeLessThan(keptAtMost);
  },
);
