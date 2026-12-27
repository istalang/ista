/**
 * One runner a fuel for the process, whichever thread it runs side programs on: programs checked on
 * one runner can start from each other's checks, and a second would run what the first ran.
 */

import type { SideProgramRunner } from '../../../definition/run/side-programs.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';

/** `made`, asked once for each fuel. */
export function onePerFuel(
  made: (fuel?: number) => SideProgramRunner,
): (fuel?: number) => SideProgramRunner {
  const runners = new Map<number | undefined, SideProgramRunner>();
  return (fuel) => memo(runners, fuel, () => made(fuel));
}
