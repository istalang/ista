import { it } from 'vitest';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { editedProgramOf } from '../../../../compile.test-kit.ts';
import { diagnoseModule } from '../../../../compile.ts';
import { idOf } from '../../../../program/program.test-kit.ts';
const main = idOf('main');
const levels = 13;
function text(open: number, first: boolean): string {
  const head = `trait Counts { fn counts(self: Self) -> Int }
struct Box<S> { n: Int }
fn counts<S>(self: Box<S>) -> Int: annotations<any(Counts), S>().map(fn(each): each.counts()).length()
struct Bag<S> { n: Int }
fn counts<S>(self: Bag<S>) -> Int: annotations<any(Counts), S>().map(fn(each): each.counts()).length()
`;
  const steps = Array.from({ length: levels }, (_, at) =>
    at < 7 || open > at
      ? `@Box<D${at + 1}<(S, S)>>{1}\n@Bag<D${at + 1}<Array<S>>>{2}\nstruct D${at}<S> { a: Int }`
      : `struct D${at}<S> { a: Int }`);
  const a = first ? 'fn a() -> Int: Box<D0<Int>>{1}.counts()\n' : '';
  return [head, ...steps, `struct D${levels}<S> { a: Int }`, `${a}fn b() -> Int: Box<D1<(Int, Int)>>{1}.counts()`, ''].join('\n');
}
function reported(program: ReturnType<typeof stdProgramOf>) {
  const { diagnostics, source } = diagnoseModule(program, main) as any;
  return diagnostics.map((d: any) => `${d.code}@${source.text.slice(d.span.start, d.span.start + 22)}`);
}
it('probe', () => {
  for (const after of [9, 10, 11, 12, 13]) {
    for (const keepsFirst of [true, false]) {
      const before = text(7, true);
      const edited = text(after, keepsFirst);
      console.log(`RESULT open=${after} keepsA=${keepsFirst} before=${JSON.stringify(reported(stdProgramOf({ main: before })))} fresh=${JSON.stringify(reported(stdProgramOf({ main: edited })))} edited=${JSON.stringify(reported(editedProgramOf({ main: edited }, { main: before })))}`);
    }
  }
}, 280000);
