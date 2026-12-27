/**
 * What `@CompileTime` says, word for word, and that it follows an edit to another module alone,
 * through the checker kept across edits: the code of a function it reaches two calls away, and a
 * type coming to hold a computed alias. What it refuses is a conformance test, in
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
fn helper(n: Int) -> Int: inner(n)
fn inner(n: Int) -> Int: n
@CompileTime{false}
extern fn never() -> Int
fn far() -> Int: never()`;

const main = `from '/pkg/lib' import Carrier, far, Gen, helper, hook, User
@CompileTime
fn direct(key: Gen<User>) -> Int: 1
@CompileTime
fn through(carrier: Carrier) -> Int: 1
@CompileTime
fn calls() -> Int: helper(1)
@CompileTime
fn reaches() -> Int: far()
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
  const reaches =
    "'reaches' is @CompileTime and, through 'far', reaches 'never', which no build can use: it is marked @CompileTime{false} (§5.5).";
  expect(messages()).toEqual([names, reaches, reads]);
  const edited = lib
    .replace('fn inner(n: Int) -> Int: n', 'fn inner(n: Int) -> Int: hook(n)')
    .replace('struct Carrier { n: Int }', 'struct Carrier { n: Int, key: Gen<User> }');
  program = stdProgramOf({ main, lib: edited }, program);
  checker = checkedApart(program, { previous: checker });
  expect(messages()).toEqual([
    names,
    "'through' is @CompileTime and names 'Carrier', which holds 'Gen', an alias computed by a call: its type would need a function run before this one is known (§5.5).",
    "'calls' is @CompileTime and, through 'helper', 'inner', reads the constant 'hook', whose type fn(Int) -> Int holds a function: what it calls isn't known here (§5.5).",
    reaches,
    reads,
  ]);
});

it('judges a chain of calls as long as a program writes, no deeper on the stack', () => {
  const links = Array.from({ length: 6000 }, (_, index) =>
    index === 0 ? 'fn f0() -> Int: never()' : `fn f${index}() -> Int: f${index - 1}()`,
  );
  const chain = ['@CompileTime{false}', 'extern fn never() -> Int', ...links].join('\n');
  const top = "from '/pkg/lib' import f5999\n@CompileTime\nfn top() -> Int: f5999()";
  const checker = checkedApart(stdProgramOf({ main: top, lib: chain }));
  const [message, ...others] = checker.diagnosticsOf(idOf('main')).map((each) => each.message);
  expect(others).toEqual([]);
  expect(message?.startsWith("'top' is @CompileTime and, through 'f5999', 'f5998', ")).toBe(true);
  expect(message?.includes("'f0', reaches 'never', which no build can use")).toBe(true);
});
