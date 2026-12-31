/** A declaration's name as its author wrote it, from what the toolchain spells. */

import { describe, expect, it } from 'vitest';
import { declaredName, functionName, modulePath, ownName } from './spelled-names.ts';

describe('a function as its author wrote it', () => {
  it('drops the module, the parameters and the type arguments, whatever they hold', () => {
    expect(functionName('/pkg/main.requestLeave(/pkg/main.Leave)')).toBe('requestLeave');
    expect(functionName('/std/runtime.once<String>')).toBe('once');
    expect(
      functionName('/std/runtime.delegate<#/std/prelude.Result<#/pkg/main.Receipt<>,String>>'),
    ).toBe('delegate');
    expect(functionName('/std/time.delay<#/std/prelude.Live<>>')).toBe('delay');
    expect(functionName('/pkg/main.pair<(Int,String)>((Int,String))')).toBe('pair');
    // A trace's frame, as the shop's crash under `ista dev` told it: it once read `DbError<>>>`.
    expect(
      functionName(
        '/std/runtime._begun<#/std/prelude.Result<|<#/pkg/purchase.Receipt<>,None>,#/lib/orm/sql/errors.DbError<>>>',
      ),
    ).toBe('_begun');
  });

  it('keeps a method with its type', () => {
    expect(functionName('/pkg/shop/schema.Order.total(/pkg/shop/schema.Order)')).toBe(
      'Order.total',
    );
  });

  it('says a block or a lambda by the function it is written in', () => {
    expect(functionName('/pkg/main.main.lambda')).toBe('block in main');
    expect(
      functionName(
        '/std/runtime.delegate<#/std/prelude.Result<#/pkg/main.Receipt<>,String>>.lambda',
      ),
    ).toBe('block in delegate');
  });
});

describe('a module with a dot in its folder', () => {
  it('keeps the whole path as the module', () => {
    expect(functionName('/pkg/a.b/main.f()')).toBe('f');
    expect(modulePath('/pkg/a.b/main.Leave.approve(/pkg/a.b/main.Leave)')).toBe('/pkg/a.b/main');
  });
});

describe('a type as its author wrote it', () => {
  it('drops its arguments, and its module for its own name', () => {
    const box = '/pkg/a.b/main.Box<#/pkg/main.Leave<>,(Int,String)>';
    expect(declaredName(box)).toBe('/pkg/a.b/main.Box');
    expect(ownName(box)).toBe('Box');
  });
});
