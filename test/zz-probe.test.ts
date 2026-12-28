/** Scratch probe: never committed. */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { outcomesOf, reportsOf } from './main-runs.test-kit.ts';

it('probe', { timeout: 300_000 }, async () => {
  const source = readFileSync(process.env['PROBE'] as string, 'utf8');
  const outcomes = outcomesOf(await reportsOf(source));
  console.log(outcomes.join('\n'));
  expect(outcomes.filter((each) => !each.endsWith(': passed'))).toEqual([]);
});
