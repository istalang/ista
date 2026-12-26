/**
 * A manifest building without end ends as an error on the budget users run on (§13.2, §14,
 * *Budgets*), never as its toolchain's death: the default fuel of a side program's runner, fifty
 * times the tests' own, where what a unit of fuel stands for decides it.
 *
 * - **What fuel prices** ends as out of fuel (5972), with no look at the heap at all, having kept no
 *   more than its fuel paid for.
 * - **What fuel doesn't price**, a string joined and then written out whole by its first read, and
 *   `Int`s of any size, ends as a panic (5970) by the heap its run really grew
 *   (runtime/run/executions/heap-growth.ts).
 *
 * In the slow tier: each run spends up to the whole default.
 */

import process from 'node:process';
import { expect, it } from 'vitest';
import { tempProject } from '../../../test/project.test-kit.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { diagnoseModule } from '../../compiler/compile.ts';
import type { SideProgramRunner } from '../../definition/run/side-programs.ts';
import { codesIn } from '../../foundation/diagnostics/diagnostic.test-kit.ts';
import { heapOverrunMessage } from '../../foundation/language/failure-messages.ts';
import { sideProgramRunner } from '../../runtime/host/side-program.ts';
import { stdNatives } from '../../stdlib/natives.ts';
import { rootManifest } from '../package-root.ts';
import { processHeap } from '../process/process-heap.ts';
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

const unpriced: readonly Growth[] = [
  // A joined string is a rope until something reads it, which then writes it out whole: what each
  // turn keeps is 1 MB, though the reader gives back next to nothing.
  ...(
    [
      ['startsWith', 'const read = t.startsWith("a")'],
      ['includes', 'const read = t.includes("a")'],
      ['iteration left at its first code point', 'for c in t: break'],
    ] as const
  ).map(
    ([reader, reading]): Growth => [
      `an array taking a long joined string read by ${reader} each turn`,
      [
        '  let s = "ab"\n  for _ in 0..19: s = s + s\n  let all: Array<String> = []',
        `  const t = s + "x"\n    ${reading}\n    all.push(t)`,
      ],
    ],
  ),
  // Each sum a new Int of 125 KB, for the one unit an operation on Ints costs.
  [
    'an array taking a large Int each turn',
    [
      '  let big = 2\n  for _ in 0..20: big = big * big\n  let all: Array<Int> = []',
      '  all.push(big + n)',
    ],
  ],
];

/**
 * The heap a run on the default fuel may grow by: at 16 to 32 bytes a unit
 * (foundation/language/fuel-units.ts) under 1.6 GB, where each priced case grew past 3 GB unpriced;
 * and past a side run's bound by no more than a stretch between two looks takes.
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

it.each(unpriced)(
  '%s panics by the heap it grew (5970)',
  {
    timeout: longTestTimeout,
  },
  (_what, lines) => {
    const runner = sideProgramRunner(stdNatives, { heap: processHeap });
    const { diagnostics, grown } = readGrowing(lines, runner);
    expect(codesIn(diagnostics)).toEqual([5970]);
    expect(diagnostics[0]?.message).toContain(heapOverrunMessage);
    expect(grown).toBeLessThan(keptAtMost);
  },
);
