/**
 * The std's externs no build can use (§5.5) against the capabilities a build-time run refuses
 * (§5.1, runtime/run/executions/refused-capabilities.ts): each capability a std native reaches is
 * listed here with the externs whose natives reach it, and exactly those carry
 * `@CompileTime{false}`. The checker refuses code reaching one before a run; the run refuses the
 * capability itself, for what no text names. A capability added to the one without the other
 * fails here: by its type, a new capability must say which externs reach it.
 */

import { expect, it } from 'vitest';
import type { RefusedCapability } from '../foundation/language/run-failure.ts';
import { stdExterns } from './std-externs.test-kit.ts';

/** The std externs reaching each capability; a host's externs are no std's. */
const reaching = {
  clock: ['time.now'],
  random: ['random.integer', 'random.uuid'],
  log: ['log.write'],
  instance: ['runtime.id'],
} as const satisfies Record<Exclude<RefusedCapability, 'host'>, readonly string[]>;

it('mark exactly the externs reaching a capability a build-time run refuses', () => {
  const { checker, externs } = stdExterns();
  const marked = externs
    .filter(({ declaration }) => checker.annotations.compileTimeOf(declaration) === false)
    .map(({ module, declaration }) => `${module}.${declaration.name.text}`);
  expect(marked.toSorted()).toEqual(Object.values(reaching).flat().toSorted());
});
