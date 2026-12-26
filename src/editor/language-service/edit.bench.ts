/**
 * How long an edit takes to reach an editor as diagnostics, measured with `npm run bench` and kept
 * out of `npm run verify`, as the parser's speed is (parse.bench.ts).
 *
 * The budget is docs/work/done/m6-m7/incremental-checking.md's (Acceptance, 7A.7): the median of 30
 * edits inside one function's body, from the new text to the edited module's diagnostics, on an
 * Apple M2 Max, is at most 5 ms for a 246-line module and 15 ms for a 2,098-line one. The modules
 * are the benchmarks' (bench-modules.test-kit.ts), which have grown a little since. Each edit
 * goes through the workspace, as an editor's does, and changes a call's argument
 * back and forth (`editedOf`), so every iteration is an edit.
 *
 * A cold open is timed too: a new workspace's first diagnostics of the module, which check every
 * std body its functions reach (static lifetimes' summaries, docs/work/done/static-lifetimes/design.md
 * §8). It has no budget of its own; the rule's share of both is design.md §8's, measured paired
 * against the rule off.
 */

import { test as it } from 'vitest';
import {
  benchModule,
  benchWorkspace,
  editedOf,
  largeModule,
  smallModule,
} from './bench-modules.test-kit.ts';

const fixtures = [
  { ...smallModule, budget: 5 },
  { ...largeModule, budget: 15 },
];

it.for(fixtures)(
  'an edit inside one body of $title',
  async ({ text, budget }, { annotate, bench, expect }) => {
    const edited = editedOf(text);
    const open = benchWorkspace();
    open.write(benchModule, text);
    expect(edited).not.toBe(text);
    expect(open.diagnosticsOf(benchModule)?.diagnostics).toEqual([]);
    let next = edited;
    const { latency } = await bench('new text to diagnostics', () => {
      open.write(benchModule, next);
      open.diagnosticsOf(benchModule);
      next = next === edited ? text : edited;
    }).run({ time: 0, iterations: 30, warmupTime: 0, warmupIterations: 5 });
    await annotate(`median ${latency.p50.toFixed(1)} ms (budget ${budget} ms on an Apple M2 Max)`);
  },
);

it.for(fixtures)('a cold open of $title', async ({ text }, { annotate, bench, expect }) => {
  const { latency } = await bench('new workspace to diagnostics', () => {
    const open = benchWorkspace();
    open.write(benchModule, text);
    expect(open.diagnosticsOf(benchModule)?.diagnostics).toEqual([]);
  }).run({ time: 0, iterations: 5, warmupTime: 0, warmupIterations: 1 });
  await annotate(`median ${latency.p50.toFixed(1)} ms`);
});
