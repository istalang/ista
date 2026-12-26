/**
 * Calls of one program's functions, each lowered as a constant's call is, a side program of its
 * own, over what a snapshot kept of the others: generic code at the program's own types, lambdas,
 * a struct holding an `any` value, and code naming an `any` type's variants, which each program
 * numbers itself.
 */

import type { SideProgram } from '../../../../definition/run/side-programs.ts';
import { Entries } from '../../../../foundation/structures/memo/entries/index.ts';
import { stdProgramOf } from '../../../binder/bind.test-kit.ts';
import { bindProgram } from '../../../binder/bind.ts';
import type { Checker } from '../../../checker/check.ts';
import { checkerOf } from '../../../compile.ts';
import { idOf } from '../../../program/program.test-kit.ts';
import { lowerSideProgram } from '../../synthesized/side-programs/side-lowering.ts';
import { rootInstance } from '../instances/index.ts';
import { SnapshotLowering } from './snapshot-lowering.ts';
import { StdLowering } from './std-lowering.ts';

const main = `
from '/std/json' import Encodable
struct Money:
  cents: Int
struct Held:
  name: String
  value: any(Encodable)
fn isOne<T>(value: any(Encodable)) -> Bool:
  match value:
    case T: true
    case _: false
fn kind(held: Held) -> Int:
  if isOne<Int>(held.value):
    return 1
  if isOne<String>(held.value):
    return 2
  3
fn kinds(held: Array<Held>) -> Array<Int>: held.map(fn(each: Held) -> Int: kind(each))
fn doubled<T>(items: Array<T>) -> Array<T>: [...items, ...clone(items)]
fn ints() -> Array<Int>: kinds([Held{name: "a", value: 1}, Held{name: "b", value: "b"}])
fn floats() -> Array<Int>: kinds([Held{name: "c", value: 1.5}])
fn bools() -> Bool: isOne<Bool>(true) and isOne<Int>(2)
fn sums() -> Int: doubled([Money{cents: 1}, Money{cents: 2}]).map(fn(m: Money) -> Int: m.cents).length()
fn names() -> Array<String>: doubled([Held{name: "d", value: none}]).map(fn(h: Held) -> String: h.name)
fn both() -> Int: ints().length() + floats().length() + sums()
`;

export const calls = ['ints', 'floats', 'bools', 'sums', 'names', 'both'] as const;
export type Call = (typeof calls)[number];

export const checker: Checker = checkerOf(stdProgramOf({ main }));

/** What a call is lowered over: the entries a snapshot kept, over those of a std lowering of its own. */
export interface Kept {
  readonly std: StdLowering;
  readonly snapshot?: SnapshotLowering;
}

/** A snapshot with nothing kept yet, nor of the std. */
export const snapshotOf = (): Kept => ({
  std: new StdLowering(),
  snapshot: new SnapshotLowering(new Entries()),
});

/** The side program calling `call`, taking over what `kept` holds. */
export function callProgram(call: Call, kept: Kept, observe?: (key: string) => void): SideProgram {
  const named = bindProgram(checker.program).exportsOf(idOf('main')).get(call);
  const [declaration] = named?.kind === 'functions' ? named.overloads : [];
  if (declaration === undefined) {
    throw new Error(`No function is named ${call}.`);
  }
  const callee = {
    kind: 'function',
    instance: rootInstance(checker, declaration),
    binding: [],
  } as const;
  return lowerSideProgram(
    checker,
    () => [{ kind: 'call', anchor: declaration, callee, arguments: [], reads: 'value' }],
    { ...kept, fold: false, observe },
  ).program;
}
