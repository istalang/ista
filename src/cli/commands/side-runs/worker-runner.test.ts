/**
 * The two bounds of a side run held to each other (worker-runner.ts `runnerMemoryMb`): the worker's
 * heap takes more than the default fuel can pay for, so what fuel prices ends by its fuel.
 */

import { expect, it } from 'vitest';
import { defaultSideFuel } from '../../../definition/run/side-programs.ts';
import { mostBytesPerUnit } from '../../../foundation/language/fuel-units.ts';
import { runnerMemoryMb } from './worker-runner.ts';

it("leaves a runner's heap more than the default fuel can pay for", () => {
  const megabyte = 2 ** 20;
  expect(runnerMemoryMb * megabyte).toBeGreaterThan(defaultSideFuel * mostBytesPerUnit);
});
