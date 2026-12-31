/**
 * Stepping over a context and its jobs as one track (docs/arch/playground.md, Stepping), through
 * a session: a step into a `delegate` walks the job's lines and comes back to the context's, a
 * step over runs the job whole with its line, and the start that serves the job has none of its
 * lines.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import type { RanBy } from '../protocol/ran-by.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { main, session } from './stepping.test-kit.ts';

const testing = closedAfterEach(afterEach);

/** A context that delegates a job of the program's own live code, on a line between two of its own. */
const delegating = program(
  runtimeImport,
  'live async fn noted(n: Int) -> Int:',
  '  const more = n + 1',
  '  more',
  'ista async fn order() -> Int:',
  '  const first = 1',
  '  const got = await runtime.delegate noted(first)',
  '  got + 1',
  'live async fn main() -> Int:',
  '  const made = await runtime.once("k") order()',
  '  made',
);
const order: RanBy = { context: 'k' };
const lines = { first: 6, delegate: 7 };

/** The program run to its end; a line said with a dot is one its stream stopped on (stepping.test-kit.ts). */
async function ran() {
  const tested = session(testing, delegating);
  await tested.startMain();
  await tested.ended();
  return tested;
}

describe("a step in a context, over its jobs' lines", () => {
  it("walks into the job's lines from its `delegate`, and back to the context's after them", async () => {
    const { walked, at, view, step } = await ran();
    const from = await at(order, lines.first);
    expect(await walked(['into', 'into', 'into', 'into'], order, from)).toEqual([
      '7.',
      '3',
      '4',
      '8.',
    ]);
    // In the job it stands in the job's stream, whoever is selected.
    const delegate = await at(order, lines.delegate);
    const { place } = await step('into', order, delegate);
    expect(view.get().moments[place?.moment ?? -1]?.stream).toBe('job:0:0:k');
  });

  it('runs the job whole with the line that delegates it, over and back', async () => {
    const { walked, at } = await ran();
    const from = await at(order, lines.first);
    expect(await walked(['over', 'over'], order, from)).toEqual(['7.', '8.']);
    const last = await at(order, 8);
    expect(await walked(['back', 'back'], order, last)).toEqual(['7.', '6']);
  });

  it('comes back from the job to the line that delegated it', async () => {
    const { walked, step, at } = await ran();
    const { place } = await step('into', order, await at(order, lines.delegate));
    expect(await walked(['back'], order, place)).toEqual(['7']);
  });

  it('leaves the start that served the job none of its lines', async () => {
    const { walked, done } = await ran();
    expect(await walked(['into', 'into'], main, undefined)).toEqual(['10.', '11.']);
    const { steps } = await done({ kind: 'steps', stream: 'start:main', from: 0, to: 999 });
    const functions = steps.flatMap((step) => (step.kind === 'call' ? [step.function] : []));
    expect(functions.filter((name) => name.startsWith('/pkg/'))).toEqual(['/pkg/main.main']);
  });
});
