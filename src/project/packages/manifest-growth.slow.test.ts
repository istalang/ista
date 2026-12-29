/**
 * A manifest building values without end is stopped by its fuel on the budget users run on (§13.2,
 * §14, *Budgets*): the default of a side program's runner, fifty times the tests' own, where what a
 * unit of fuel stands for decides whether the run ends as an error or fills its host's memory. Each
 * ends as out of fuel (5972) having kept no more than its fuel paid for, in process, with nothing
 * else to bound it. What fuel doesn't price is the worker's to bound
 * (cli/commands/side-runs/worker-runner.slow.test.ts).
 *
 * In the slow tier: each run spends the whole default.
 */

import process from 'node:process';
import { expect, it } from 'vitest';
import { tempProject } from '../../../test/project.test-kit.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { diagnoseModule } from '../../compiler/compile.ts';
import type { SideProgramRunner } from '../../definition/run/side-programs.ts';
import { codesIn } from '../../foundation/diagnostics/diagnostic.test-kit.ts';
import { sideProgramRunner } from '../../runtime/host/side-program.ts';
import { stdNatives } from '../../stdlib/natives.ts';
import { diskFiles } from '../files/disk-files.ts';
import { rootManifest } from '../package-root.ts';
import { readManifest } from './manifests.ts';

/** A manifest's growth: what its function holds, and the turn of its endless loop. */
type Growth = readonly [what: string, lines: readonly [held: string, turn: string]];

const priced: readonly Growth[] = [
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
];

/**
 * The heap a run on the default fuel may grow by: at 16 to 32 bytes a unit
 * (foundation/language/fuel-units.ts) under 1.6 GB, where each of these grew past 3 GB unpriced.
 */
const keptAtMost = 1.6 * 2 ** 30;

/** The manifest whose name a function gives that holds `held` and loops on `turn` without end. */
function manifestGrowing([held, turn]: Growth[1]): string {
  return [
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
}

/** What reading the manifest growing as `lines` say reports, on `sideRunner`, and the heap it left grown. */
function readGrowing(lines: Growth[1], sideRunner: SideProgramRunner) {
  const before = process.memoryUsage().heapUsed;
  const read = readManifest(tempProject({ 'package.ista': manifestGrowing(lines) }), {
    files: diskFiles,
    sideRunner,
  });
  const diagnostics =
    read.kind === 'invalid' ? diagnoseModule(read.program, rootManifest).diagnostics : [];
  return { diagnostics, grown: process.memoryUsage().heapUsed - before };
}

it.each(priced)(
  '%s runs out of fuel (5972), with no look at the heap',
  {
    timeout: longTestTimeout,
  },
  (_what, lines) => {
    const { diagnostics, grown } = readGrowing(lines, sideProgramRunner(stdNatives));
    expect(codesIn(diagnostics)).toEqual([5972]);
    // Whatever was collected meanwhile, a run that kept what its fuel didn't pay for holds more.
    expect(grown).toBeLessThan(keptAtMost);
  },
);
