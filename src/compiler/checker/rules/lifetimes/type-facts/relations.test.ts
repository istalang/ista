/**
 * The relations (relations.ts): sharing through an unbounded node, both ways round for a wrapper
 * and a sibling, and type parameters as wildcards.
 */

import { describe, expect, it } from 'vitest';
import { unreachable } from '../../../../../foundation/structures/unreachable.ts';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { parameterTypesOf } from '../../../check.test-kit.ts';
import { checkedApart } from '../../../checked-apart.test-kit.ts';
import type { NominalType, Type } from '../../../types/type/index.ts';
import { mayAlias, typeRelations } from './relations.ts';

const source = `
struct Wrapper { items: Array<Int> }
struct Sibling { more: Array<Int> }
struct Labels { names: Array<String> }
struct Flat { count: Int, name: String }
shared struct Box<T> { value: T }
struct Holder { box: Box<Array<Int>> }
fn types<T>(
  wrapper: Wrapper,
  sibling: Sibling,
  labels: Labels,
  flat: Flat,
  ints: Array<Int>,
  generic: T,
  holder: Holder,
  intBox: Box<Int>,
  textBox: Box<String>,
  anyBox: Box<T>,
  nested: Array<Array<Int>>,
  arrayBox: Box<Array<Int>>,
): ()
`;
const program = stdProgramOf({ 'main.ista': source });
const checker = checkedApart(program);
const names = [
  'wrapper',
  'sibling',
  'labels',
  'flat',
  'ints',
  'generic',
  'holder',
  'intBox',
  'textBox',
  'anyBox',
  'nested',
  'arrayBox',
] as const;
const parameters = parameterTypesOf(checker, program, 'types');
const types = Object.fromEntries(
  names.map((name, index) => [name, parameters[index] ?? unreachable(`No parameter ${name}.`)]),
) as Record<(typeof names)[number], Type>;

const relations = typeRelations(checker);

function handle(type: Type): NominalType {
  return type.kind === 'nominal' ? type : unreachable('A handle is nominal.');
}

describe('mayShare', () => {
  it('shares a wrapper with what it wraps, either way round', () => {
    expect(relations.mayShare(types.wrapper, types.ints)).toBe(true);
    expect(relations.mayShare(types.ints, types.wrapper)).toBe(true);
  });

  it('shares siblings holding one kind of node, either way round', () => {
    expect(relations.mayShare(types.wrapper, types.sibling)).toBe(true);
    expect(relations.mayShare(types.sibling, types.wrapper)).toBe(true);
    expect(relations.mayShare(types.nested, types.wrapper)).toBe(true);
  });

  it('keeps apart values whose nodes differ, or that hold none', () => {
    expect(relations.mayShare(types.wrapper, types.labels)).toBe(false);
    expect(relations.mayShare(types.flat, types.flat)).toBe(false);
    expect(relations.mayShare(types.holder, types.ints)).toBe(false);
  });

  it('takes a type parameter as sharing with anything', () => {
    expect(relations.mayShare(types.generic, types.flat)).toBe(true);
    expect(relations.mayShare(types.labels, types.generic)).toBe(true);
  });
});

describe('mayAlias', () => {
  it('tells handles apart by their type arguments', () => {
    expect(mayAlias(handle(types.intBox), handle(types.intBox))).toBe(true);
    expect(mayAlias(handle(types.intBox), handle(types.textBox))).toBe(false);
  });

  it('takes a type parameter as a wildcard', () => {
    expect(mayAlias(handle(types.anyBox), handle(types.textBox))).toBe(true);
    expect(mayAlias(handle(types.intBox), handle(types.anyBox))).toBe(true);
  });
});
