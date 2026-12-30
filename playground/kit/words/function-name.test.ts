/** A function's and a type's name as their author wrote them, from what the toolchain spells. */

import { describe, expect, it } from 'vitest';
import { functionName, typeName } from './function-name.ts';

describe('a function as its author wrote it', () => {
  it('drops the module, the parameters and the type arguments, whatever they hold', () => {
    expect(functionName('/pkg/main.requestLeave(/pkg/main.Leave)')).toBe('requestLeave');
    expect(functionName('/std/runtime.once<String>')).toBe('once');
    expect(
      functionName('/std/runtime.delegate<#/std/prelude.Result<#/pkg/main.Receipt<>,String>>'),
    ).toBe('delegate');
    expect(functionName('/std/time.delay<#/std/prelude.Live<>>')).toBe('delay');
    expect(functionName('/pkg/main.pair<(Int,String)>((Int,String))')).toBe('pair');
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

describe('a type as its author wrote it', () => {
  it('drops the modules and keeps the arguments', () => {
    expect(typeName('/pkg/main.Decision')).toBe('Decision');
    expect(typeName('/std/prelude.Result<#/pkg/main.Receipt<>,String>')).toBe(
      'Result<Receipt, String>',
    );
    expect(typeName('/std/prelude.Future<Unit,#/std/prelude.Live<>>')).toBe('Future<Unit, Live>');
  });

  it('writes a union with none as an optional', () => {
    expect(typeName('|<None,String>')).toBe('String?');
    expect(typeName('|<Int,None,String>')).toBe('(Int | String)?');
    expect(typeName('|<Int,String>')).toBe('Int | String');
  });
});
