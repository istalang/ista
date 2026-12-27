/**
 * A check and a build refuse the same instantiations no call writes (§8.1, §8.3): a build checks
 * what it uses and never runs a module's check, so each rule over what a read out of an `any`
 * finds, or a read by trait takes, is held to answer both. Lowering stops at an instantiation the
 * checker didn't judge; a build that fails with the check's code never reached it.
 */

import { describe, expect, it } from 'vitest';
import { codesIn } from '../../../../../../foundation/diagnostics/diagnostic.test-kit.ts';
import { stdProgramOf } from '../../../../../binder/bind.test-kit.ts';
import { compileProgram, diagnose } from '../../../../../compile.ts';
import type { ProgramDiagnostics } from '../../../../../module-diagnostics.ts';
import { idOf } from '../../../../../program/program.test-kit.ts';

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

const cases: readonly {
  readonly name: string;
  readonly codes: readonly number[];
  readonly text: string;
}[] = [
  {
    name: 'a value read out of an `any` as another',
    codes: [5156],
    text: `${shared}
live async fn main():
  const v: Int? = none
  const r = ask(Q<Int?>{v})
`,
  },
  {
    name: 'the value put in by generic code, at the call deciding its type',
    codes: [5156],
    text: `${shared}
fn outer<T: D>(v: T) -> Int: ask(Q<T>{v})
live async fn main():
  const v: Int? = none
  const r = outer<Int?>(v)
`,
  },
  {
    name: 'a value read out as a type parameter a call makes an `any`',
    codes: [5156],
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
    codes: [5156],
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
    codes: [5156],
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
    codes: [5156],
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
    codes: [5156],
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
    codes: [5146],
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
    codes: [5156],
    text: `${shared}
@Q<Int?>{none}
struct Marked { n: Int }
live async fn main():
  const r = ask(annotations<any(A), Marked>()[0])
`,
  },
  {
    name: 'a witness a read out of an `any` finds growing its own argument',
    // Told as the function calling itself that it is (§8.1), not also as a place past its
    // budget.
    codes: [5111],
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
    codes: [5146],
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

/**
 * Two chains of reads by trait that never meet: `Grow<S>`'s annotation leads `one` on to
 * `Mark<Array<S>>`, and `Mark<S>`'s leads `two` on to `Grow<S>`. Their edges close a growing
 * cycle only pooled, which no reader makes: `mark` is the annotation `Mark` carries for `one`.
 */
function chainsApart(mark: string, onGrow: string): string {
  return `
trait D { fn d(self: Self) -> String }
fn d<T>(self: T?) -> String: "maybe"
fn d(self: Int) -> String: "int"
fn wrap<T: D>(x: T) -> any(D): x
trait One { fn one(self: Self) -> Int }
trait Two { fn two(self: Self) -> Int }
trait Go { fn go(self: Self) -> Int }
struct R1<S> { n: Int }
struct R2<S> { n: Int }
struct R3<S> { n: Int }
struct Bad<T: D> { v: T }
fn one<T: D>(self: Bad<T>) -> Int: 1
fn go<T: D>(self: Bad<T>) -> Int: wrap(self.v).d().length()
fn one<S>(self: R3<S>) -> Int: 1
fn go<S>(self: R3<S>) -> Int: R1<S>{1}.one()
fn one<S>(self: R1<S>) -> Int:
  let total = 0
  for each in annotations<any(One), S>():
    total = total + each.one()
    if each is any(Go):
      total = total + each.go()
  total
fn two<S>(self: R2<S>) -> Int:
  let total = 0
  for each in annotations<any(Two), S>():
    total = total + each.two()
  total
@${onGrow}<Mark<Array<S>>>{1}
struct Grow<S> { a: Int }
@R2<Grow<S>>{1}
@${mark}
struct Mark<S> { a: Int }
live async fn main():
  const q = R2<Mark<Int>>{1}.two()
  const r = R1<Grow<Int>>{1}.one()
`;
}

/** `count` generic structs, each put into one `any`, the witness of each returning the next. */
function witnessesInTurn(count: number): string {
  const structs = Array.from({ length: count }, (_, at) => {
    const next = at + 1 < count ? `Q${at + 1}<S>{self.v}` : 'self';
    return `
struct Q${at}<S> { v: S }
fn a<S>(self: Q${at}<S>) -> any(A): ${next}
fn b<S>(self: Q${at}<S>) -> Int: 1
fn use${at}() -> Int: ask(Q${at}<Int>{1})`;
  });
  return `
trait A { fn a(self: Self) -> any(A) }
trait B { fn b(self: Self) -> Int }
fn ask(x: any(A)) -> Int:
  if x is any(B):
    return x.b()
  0
${structs.join('')}
live async fn main():
  const r = use0()
`;
}

/**
 * `count` structs, each annotated with the next at its own type argument, read by trait and each
 * annotation tested as another `any`: one instance decides the value put in and the move reading
 * it, so the chain's edges reach a conversion found by two histories.
 */
function annotatedInTurn(count: number): string {
  const structs = Array.from({ length: count }, (_, at) => {
    const next = at + 1 < count ? `@Q<G${at + 1}<S>>{1}\n` : '';
    return `${next}struct G${at}<S> { n: Int }`;
  });
  return `
trait A<X> { fn a(self: Self, x: X?) -> Int }
trait B<X> { fn b(self: Self, x: X?) -> Int }
struct Q<S> { n: Int }
fn a<S, X>(self: Q<S>, x: X?) -> Int: 1
fn b<S, X>(self: Q<S>, x: X?) -> Int:
  let total = 0
  for each in annotations<any(A<S>), S>():
    if each is any(B<S>):
      total = total + each.b(none)
  total
${structs.join('\n')}
fn go(x: Int?) -> Int: Q<G0<Int>>{1}.b(x)
live async fn main():
  const r = go(1)
`;
}

/**
 * `depth` structs, each annotated twice with the next, at two types built from its own argument,
 * every annotation's witness reading the annotations of what it holds: 2^depth distinct instances
 * and no cycle.
 */
function annotatedTwiceInTurn(depth: number): string {
  const structs = Array.from(
    { length: depth },
    (_, at) =>
      `@Box<D${at + 1}<Array<S>>>{1}\n@Bag<D${at + 1}<(S, S)>>{2}\nstruct D${at}<S> { a: Int }`,
  );
  return `
trait Counts { fn counts(self: Self) -> Int }
struct Box<S> { n: Int }
fn counts<S>(self: Box<S>) -> Int:
  annotations<any(Counts), S>().map(fn(each): each.counts()).length()
struct Bag<S> { n: Int }
fn counts<S>(self: Bag<S>) -> Int:
  annotations<any(Counts), S>().map(fn(each): each.counts()).length()
${structs.join('\n')}
struct D${depth}<S> { a: Int }
live async fn main():
  const r = Box<D0<Int>>{1}.counts()
`;
}

/**
 * `count` generic structs, the witness of each putting in the next at a type twice its own: as
 * many instances, the last of a type of 2^count parts. `reads` has a read take each out as another
 * `any`, so a check follows the values code writes as a build does.
 */
function witnessesDoubling(count: number, reads: boolean): string {
  const structs = Array.from({ length: count }, (_, at) => {
    const next = at + 1 < count ? `Q${at + 1}<(S, S)>{self.n}` : 'self';
    return `
struct Q${at}<S> { n: Int }
fn a<S>(self: Q${at}<S>) -> any(A): ${next}
fn b<S>(self: Q${at}<S>) -> Int: 1`;
  });
  return `
trait A { fn a(self: Self) -> any(A) }
trait B { fn b(self: Self) -> Int }
fn ask(x: any(A)) -> Int:
  ${reads ? 'if x is any(B):\n    return x.b()\n  0' : '0'}
${structs.join('')}
live async fn main():
  const r = ask(Q0<Int>{1})
`;
}

/** The codes a check of `text` reports, and those a build of it does, or that it built. */
function checkedAndBuilt(text: string) {
  const program = stdProgramOf({ main: text });
  const built = compileProgram(program, idOf('main'));
  return {
    checked: errorCodes(diagnose(program)),
    built: built.kind === 'failed' ? errorCodes(built.diagnostics) : 'built',
  };
}

/** The codes of every diagnostic among `diagnostics`, one for each. */
function errorCodes(diagnostics: ProgramDiagnostics): readonly number[] {
  return codesIn([...diagnostics.values()].flatMap(({ diagnostics: each }) => each));
}

describe('an instantiation no call writes', () => {
  it.each(cases)('is refused by a check and by a build alike: $name', ({ codes, text }) => {
    expect(checkedAndBuilt(text)).toEqual({ checked: codes, built: codes });
  });

  it('is judged by its own chain, whatever chain the program runs beside it', () => {
    expect(checkedAndBuilt(chainsApart('Bad<Int?>{none}', 'R1'))).toEqual({
      checked: [5156],
      built: [5156],
    });
    expect(checkedAndBuilt(chainsApart('Bad<Int>{1}', 'R3'))).toEqual({
      checked: [],
      built: 'built',
    });
  });

  it('is found through forty annotations each read and tested in turn', () => {
    expect(checkedAndBuilt(annotatedInTurn(40))).toEqual({ checked: [], built: 'built' });
  });

  // Forty, not more: each is one more function named `a` for every search of a witness to pass
  // over, so the search, not the chain, is what a longer one would time.
  it('is found through forty witnesses each putting in the next', () => {
    expect(checkedAndBuilt(witnessesInTurn(40))).toEqual({ checked: [], built: 'built' });
  });

  it("is refused past its chain's budget, by a check and by a build alike", () => {
    const refused = { checked: [5146], built: [5146] };
    expect(checkedAndBuilt(annotatedTwiceInTurn(24))).toEqual(refused);
    expect(checkedAndBuilt(witnessesDoubling(14, true))).toEqual(refused);
  });

  it("is made within its chain's budget", () => {
    const made = { checked: [], built: 'built' };
    expect(checkedAndBuilt(annotatedTwiceInTurn(3))).toEqual(made);
    expect(checkedAndBuilt(witnessesDoubling(4, true))).toEqual(made);
  });

  // The check of the instantiation a value written makes counts the values its code writes
  // too, so no read out of an `any` is needed for a check to refuse what a build would.
  it('is refused past its budget where nothing reads an `any` out of another', () => {
    expect(checkedAndBuilt(witnessesDoubling(14, false))).toEqual({
      checked: [5146],
      built: [5146],
    });
  });
});
