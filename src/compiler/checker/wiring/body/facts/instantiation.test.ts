/**
 * A generic body read for one instantiation records no type of its own type parameters: every
 * type it records is substituted (over every corpus program: instantiation.sweep.test.ts).
 */

import { describe, expect, it } from 'vitest';
import { unreachable } from '../../../../../foundation/structures/unreachable.ts';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { programModule } from '../../../../program/modules.ts';
import { idOf } from '../../../../program/program.test-kit.ts';
import type { MemberAccess } from '../../../../syntax/expressions/access/index.ts';
import type { Match } from '../../../../syntax/expressions/control/match.ts';
import { casesOf } from '../../../../syntax/expressions/control/match.ts';
import type { Block } from '../../../../syntax/statements/index.ts';
import type { For } from '../../../../syntax/statements/loops.ts';
import { tailExpressionOf } from '../../../../syntax/statements/readings.ts';
import { bodyOf } from '../../../../syntax/tree/index.ts';
import { checkedParameters, functionNamed, parameterTypesOf } from '../../../check.test-kit.ts';
import { checkedApart } from '../../../checked-apart.test-kit.ts';
import { namesBound } from '../../../surface/patterns/checked-pattern.ts';
import type { PartStep } from '../../../surface/patterns/checked-steps.ts';
import { substitutionFor } from '../../../types/parts/substitution-building.ts';
import { openKeysIn } from '../../../types/parts/type-parts.ts';
import { typeText } from '../../../types/text/type-text.ts';
import type { Type } from '../../../types/type/index.ts';
import { intType, stringType } from '../../../types/type/primitives.ts';
import { instantiationBy } from './instantiation.ts';
import { settlingBy } from './settling.ts';

/** `text`'s function `name`, its first unnamed: the block it writes, and its body for type arguments. */
function generic(text: string, name?: string) {
  const { program, checker } = checkedParameters(text);
  const declaration = functionNamed(program, name);
  const { tree } = programModule(program, idOf('main.ista'));
  const written = bodyOf(tree, declaration) ?? unreachable('The function has a block body.');
  const body = checker.bodyOf(declaration) ?? unreachable('The function has a checked body.');
  const instantiated = (...types: readonly Type[]) =>
    body.instantiated(substitutionFor(declaration.typeParameters, types), checker);
  return { checker, written, body, instantiated };
}

/** The `match` a block opens with. */
function matchOpening(block: Block): Match {
  const [statement] = block.statements;
  return (statement?.kind === 'ExpressionStatement' ? statement.expression : statement) as Match;
}

describe('an instantiated body', () => {
  it('retains a recursive declaration root while unfolding an instantiated expression slot', () => {
    const program = stdProgramOf({
      'main.ista': 'type Tree = None | (Int, Tree)\nfn f<T>(x: T, tree: Tree): ()',
    });
    const checker = checkedApart(program);
    const [parameter, tree] = parameterTypesOf(checker, program, 'f');
    if (parameter?.kind !== 'parameter' || tree?.kind !== 'recursive') {
      throw new Error('The fixture declares a type parameter and a recursive type.');
    }
    const substitution = new Map([[parameter.declaration, tree]]);
    const instance = instantiationBy(substitution, checker);
    const field = { name: 'value', type: parameter };
    expect(settlingBy(substitution, checker)?.field(field).type.kind).toBe('recursive');
    expect(instance.declared(parameter).kind).toBe('recursive');
    expect(instance.field(field).type.kind).toBe('union');
  });

  it("gives a loop's cursor the item type of its instantiation", () => {
    const text =
      'fn count<T>(xs: Array<T>) -> Int:\n  let n = 0\n  for x in xs:\n    n += 1\n  n\n';
    const { written, instantiated } = generic(text);
    const form = instantiated(intType).iterationOf(written.statements[1] as For);
    expect(form?.kind === 'cursor' && typeText(form.item)).toBe('Int');
  });

  it("types its flow's values as its instantiation makes them, what a call gives among them", () => {
    const text = [
      'fn first<T>(xs: Array<(T, Int)>) -> T?:',
      '  match xs:',
      '    case [(x, 1), ..._]: x',
      '    case _: none',
      '',
    ].join('\n');
    const { checker, written, instantiated } = generic(text);
    const flow = instantiated(intType).flowOf(written, checker);
    const named = flow.values.flatMap(({ type }) => (type === undefined ? [] : openKeysIn(type)));
    expect(named).toEqual([]);
  });

  it("gives the names an or-pattern's alternatives bind the types of its instantiation", () => {
    const text = [
      'fn first<T>(xs: Array<T>) -> T?:',
      '  match xs:',
      '    case [x] | [x, _]: x',
      '    case _: none',
      '',
    ].join('\n');
    const { written, instantiated } = generic(text);
    const [alternatives] = casesOf(matchOpening(written));
    const checked = alternatives && instantiated(intType).patternOf(alternatives.pattern);
    expect(checked && namesBound(checked).map(({ type }) => typeText(type))).toEqual(['Int']);
  });

  it("reads a member's value as the part itself where its union collapses", () => {
    const stepRead = (step: PartStep) => {
      if (typeof step === 'number') {
        return step;
      }
      if (step.kind === 'field') {
        return `.${step.name}`;
      }
      if (step.kind !== 'member') {
        return step;
      }
      return step.union.kind === 'union' ? 'into its member' : 'the part itself';
    };
    const text = [
      'struct Box<V> { value: V }',
      'fn boxed<T>(x: Box<T> | Box<Int>) -> Int:',
      '  match x:',
      '    case Box<Int>{value} as b: value',
      '    case _: 0',
      '',
    ].join('\n');
    const { written, instantiated } = generic(text, 'boxed');
    const [taken] = casesOf(matchOpening(written));
    const read = (typeArgument: Type) =>
      taken &&
      instantiated(typeArgument)
        .patternOf(taken.pattern)
        ?.bindings.map(({ path, own }) => ({
          path: path.map(stepRead),
          narrowed: own !== undefined,
        }));
    expect(read(stringType)).toEqual([
      { path: ['into its member', '.value'], narrowed: false },
      { path: ['into its member'], narrowed: false },
    ]);
    expect(read(intType)).toEqual([
      { path: ['the part itself', '.value'], narrowed: false },
      { path: ['the part itself'], narrowed: false },
    ]);
  });

  it('keeps a field a trait requires as required, read on the type standing for the parameter', () => {
    const text = [
      'trait Sized:',
      '  fn get size(self: Self) -> Int',
      'struct Box { label: String, size: Int }',
      'fn sizeOf<T: Sized>(value: T) -> Int:',
      '  value.size',
      'fn kinds(box: Box, sized: any(Sized)):',
      '  ()',
      '',
    ].join('\n');
    const { checker, written, body, instantiated } = generic(text, 'sizeOf');
    const access = tailExpressionOf(written) as MemberAccess;
    const kinds = parameterTypesOf(checker, checker.program, 'kinds');
    const readFor = (index: number) => {
      const type = kinds[index];
      return type === undefined ? undefined : instantiated(type).fieldReadOf(access);
    };
    expect(body.fieldReadOf(access)?.kind).toBe('required');
    const onType = (index: number) => {
      const read = readFor(index);
      return read?.kind === 'required' ? read.on.kind : read?.kind;
    };
    expect([onType(0), onType(1)]).toEqual(['nominal', 'any']);
  });
});
