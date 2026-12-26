/**
 * A check and a build refuse the same instantiations no call writes (§8.1, §8.3): a build checks
 * what it uses and never runs a module's check, so each rule over what a read out of an `any`
 * finds, or a read by trait takes, is held to answer both. Lowering stops at an instantiation the
 * checker didn't judge; a build that fails with the check's code never reached it.
 */

import { describe, expect, it } from 'vitest';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { compileProgram, diagnose } from '../../../../compile.ts';
import type { ProgramDiagnostics } from '../../../../module-diagnostics.ts';
import { idOf } from '../../../../program/program.test-kit.ts';

/** What every case declares: a union meets `D` only through its own function, so `b` at one fails. */
const declared = `
trait A { fn a(self: Self) -> Int }
trait B { fn b(self: Self) -> Int }
trait D { fn d(self: Self) -> String }
fn d<T>(self: T?) -> String: "maybe"
fn d(self: Int) -> String: "int"
fn wrap<T: D>(x: T) -> any(D): x
struct Q<T: D> { v: T }
fn a<T: D>(self: Q<T>) -> Int: 1
fn b<T: D>(self: Q<T>) -> Int: wrap(self.v).d().length()
`;

/** `declared`, and a function reading its `any` out as another. */
const shared = `${declared}
fn ask(x: any(A)) -> Int:
  if x is any(B):
    return x.b()
  0
`;

const cases: readonly { readonly name: string; readonly code: number; readonly text: string }[] = [
  {
    name: 'a value read out of an `any` as another',
    code: 5156,
    text: `${shared}
live async fn main():
  const v: Int? = none
  const r = ask(Q<Int?>{v})
`,
  },
  {
    name: 'the value put in by generic code, at the call deciding its type',
    code: 5156,
    text: `${shared}
fn outer<T: D>(v: T) -> Int: ask(Q<T>{v})
live async fn main():
  const v: Int? = none
  const r = outer<Int?>(v)
`,
  },
  {
    name: 'a value read out as a type parameter a call makes an `any`',
    code: 5156,
    text: `${declared}
fn asked<T: B>(x: any(A)) -> Int:
  if x is T:
    return x.b()
  0
live async fn main():
  const v: Int? = none
  const r = asked<any(B)>(Q<Int?>{v})
`,
  },
  {
    name: 'a value a pattern binds as a type parameter a call makes an `any`',
    code: 5156,
    text: `${declared}
fn bound<T: B>(x: any(A)) -> Int:
  match x:
    case T as g: g.b()
    case _: 0
live async fn main():
  const v: Int? = none
  const r = bound<any(B)>(Q<Int?>{v})
`,
  },
  {
    name: 'a value read out through the name a pattern binds it to',
    code: 5156,
    text: `${declared}
fn named(x: any(A)) -> Int:
  if x is any(B) as g:
    return g.b()
  0
live async fn main():
  const v: Int? = none
  const r = named(Q<Int?>{v})
`,
  },
  {
    name: 'a value of a type parameter tested as an `any`, at the call deciding its type',
    code: 5156,
    text: `${declared}
fn tested<T>(x: T) -> Int:
  if x is any(B):
    return x.b()
  0
live async fn main():
  const v: Int? = none
  const r = tested(Q<Int?>{v})
`,
  },
  {
    name: 'a value a witness puts in, its type parameter deciding the type',
    code: 5156,
    text: `${shared}
trait G { fn get(self: Self) -> any(A) }
struct K<T: D> { v: T }
fn get<T: D>(self: K<T>) -> any(A): Q<T>{self.v}
live async fn main():
  const v: Int? = none
  const k: any(G) = K<Int?>{v}
  const r = ask(k.get())
`,
  },
  {
    name: 'a read by trait whose annotation a type test reads out, growing its own argument',
    code: 5111,
    text: `
trait A { fn a(self: Self) -> Int }
trait B { fn b(self: Self) -> Int }
struct Q<S> { n: Int }
fn a<S>(self: Q<S>) -> Int: 1
fn b<S>(self: Q<S>) -> Int:
  let total = 0
  for each in annotations<any(A), S>():
    if each is any(B):
      total = total + each.b()
  total
@Q<Grow<Array<S>>>{1}
struct Grow<S> { a: Int }
live async fn main():
  const r = Q<Grow<Int>>{1}.b()
`,
  },
  {
    name: 'an annotation a read by trait takes, read out as another `any`',
    code: 5156,
    text: `${shared}
@Q<Int?>{none}
struct Marked { n: Int }
live async fn main():
  const r = ask(annotations<any(A), Marked>()[0])
`,
  },
  {
    name: 'a witness a read out of an `any` finds growing its own argument',
    code: 5111,
    text: `
trait A { fn a(self: Self) -> Int }
trait B { fn b(self: Self) -> Int }
struct Q<T> { v: Int }
fn a<T>(self: Q<T>) -> Int: 1
fn b<T>(self: Q<T>) -> Int: ask(Q<Array<T>>{1})
fn ask(x: any(A)) -> Int:
  if x is any(B):
    return x.b()
  0
live async fn main():
  const r = ask(Q<Int>{1})
`,
  },
  {
    name: 'a read by trait whose witness asks for a type built from its own',
    code: 5111,
    text: `
trait Shows<X> { fn shows(self: Self, x: X?) -> Int }
struct Tag { n: Int }
@Tag{1}
struct Marked { n: Int }
fn shows<X>(self: Tag, x: X?) -> Int:
  annotations<any(Shows<Array<X>>), Marked>().length()
live async fn main():
  const r = annotations<any(Shows<Int>), Marked>().length()
`,
  },
];

/** The codes of the errors among `diagnostics`. */
function errorCodes(diagnostics: ProgramDiagnostics): readonly number[] {
  return [...diagnostics.values()].flatMap(({ diagnostics: each }) => each.map(({ code }) => code));
}

describe('an instantiation no call writes', () => {
  it.each(cases)('is refused by a check and by a build alike: $name', ({ code, text }) => {
    const program = stdProgramOf({ main: text });
    const built = compileProgram(program, idOf('main'));
    expect({
      checked: errorCodes(diagnose(program)),
      built: built.kind === 'failed' ? errorCodes(built.diagnostics) : 'built',
    }).toEqual({ checked: [code], built: [code] });
  });
});
