/**
 * What `@CompileTime` says, word for word, and that it follows an edit to another module alone,
 * through the checker kept across edits: a callee gaining the annotation, and a type coming to
 * hold a computed alias. What it refuses is a conformance test, in
 * test/conformance/05-declarations/05-annotations/.
 */

import { expect, it } from 'vitest';
import { stdProgramOf } from '../../../binder/bind.test-kit.ts';
import { idOf } from '../../../program/program.test-kit.ts';
import { checkedApart } from '../../checked-apart.test-kit.ts';

const lib = `fn keys<R: {}>() -> Type:
  let all: Array<Type> = []
  for K in keyof(R): all.push(Type.literal(K))
  Type.union(all)
type Gen<R: {}>: keyof(R) = keys<R>()
struct User { id: Int }
struct Carrier { n: Int }
const hook: fn(Int) -> Int = fn(n): n
fn helper(n: Int) -> Int: n`;

const main = `from '/pkg/lib' import Carrier, Gen, helper, hook, User
@CompileTime
fn direct(key: Gen<User>) -> Int: 1
@CompileTime
fn through(carrier: Carrier) -> Int: 1
@CompileTime
fn calls() -> Int: helper(1)
@CompileTime
fn reads() -> Int: hook(1)`;

it('words each refusal, and follows an edit to the module it reads', () => {
  let program = stdProgramOf({ main, lib });
  let checker = checkedApart(program);
  const messages = () => checker.diagnosticsOf(idOf('main')).map(({ message }) => message);
  const names =
    "'direct' is @CompileTime and names 'Gen', an alias computed by a call: its type would need a function run before this one is known (§5.5).";
  const reads =
    "'reads' is @CompileTime and reads the constant 'hook', whose type fn(Int) -> Int holds a function: what it calls isn't known here (§5.5).";
  expect(messages()).toEqual([
    names,
    "'calls' is @CompileTime and reaches 'helper', which is not: mark 'helper' @CompileTime, or take it as a function-typed parameter (§5.5).",
    reads,
  ]);
  const edited = lib
    .replace('fn helper', '@CompileTime\nfn helper')
    .replace('struct Carrier { n: Int }', 'struct Carrier { n: Int, key: Gen<User> }');
  program = stdProgramOf({ main, lib: edited }, program);
  checker = checkedApart(program, { previous: checker });
  expect(messages()).toEqual([
    names,
    "'through' is @CompileTime and names 'Carrier', which holds 'Gen', an alias computed by a call: its type would need a function run before this one is known (§5.5).",
    reads,
  ]);
});
