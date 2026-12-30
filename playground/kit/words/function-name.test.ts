/**
 * A key read as the name and the module of its function, over the keys a run really tells: a
 * start's, an extern's, and a trace's, whose frame of a generic function carries its type
 * arguments, each a qualified name with dots of its own. The keys are copied from the shop's
 * crash under `ista dev` (examples/orm/shop), where a frame of `/std/runtime` showed as
 * `DbError<>>>`.
 */

import { describe, expect, it } from 'vitest';
import { functionName, moduleOfKey } from './function-name.ts';

const instantiated =
  '/std/runtime._begun<#/std/prelude.Result<|<#/pkg/purchase.Receipt<>,None>,#/lib/orm/sql/errors.DbError<>>>';

describe("a key's function and module", () => {
  it('are read of a start key, with its parameters, and of a plain trace function', () => {
    expect(functionName('/pkg/main.order(String, Int)')).toBe('order');
    expect(moduleOfKey('/pkg/main.order(String, Int)')).toBe('/pkg/main');
    expect(functionName('/pkg/purchase._stocked')).toBe('_stocked');
    expect(moduleOfKey('/pkg/purchase._stocked')).toBe('/pkg/purchase');
    expect(moduleOfKey('main')).toBeUndefined();
  });

  it('are read of a generic function as a trace names it, never of its type arguments', () => {
    expect(functionName(instantiated)).toBe('_begun');
    expect(moduleOfKey(instantiated)).toBe('/std/runtime');
  });
});
