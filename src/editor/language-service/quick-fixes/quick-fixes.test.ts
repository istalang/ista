/** Every fix in the table, applied, leaves its module free of the diagnostic that offered it. */
import { describe, expect, it } from 'vitest';
import { codesOf } from '../../../compiler/checker/check.test-kit.ts';
import { applyEdits } from '../../../foundation/text/edits.ts';
import { mainProgram } from '../language-service.test-kit.ts';
import { quickFixesAt } from './quick-fixes.ts';

/** The fixes offered anywhere in `text`, as `main.ista`. */
function fixesIn(text: string) {
  const { program, module } = mainProgram(text);
  return quickFixesAt(program, module, { start: 0, end: text.length });
}

const sink = 'trait Sink: confined ista fn put(self: Self)\nstruct Mine {}\n';
const keeper = 'shared struct Keeper { all: Array<Array<Int>> = [] }\n';
const each = 'fn each(rows: Array<Array<Int>>, f: fn(Array<Int>)): for r in rows: f(r)\n';

describe('a quick fix', () => {
  it.each([
    [
      2143,
      'fn f(mut mut xs: Array<Int>) -> Array<Int>: { xs.push(1); xs }\n',
      'fn f(mut xs: Array<Int>) -> Array<Int>: { xs.push(1); xs }\n',
    ],
    [2144, 'fn f(mut ...xs: Int) -> Int: 1\n', 'fn f(...xs: Int) -> Int: 1\n'],
    [2144, 'fn f(xs: mut Array<Int>) -> Int: 1\n', 'fn f(xs: Array<Int>) -> Int: 1\n'],
    [2145, 'fn f(esc xs: &Array<Int>): xs.push(1)\n', 'fn f(xs: &Array<Int>): xs.push(1)\n'],
    [5009, 'fn f() -> Int: { let x = 1; x }\n', 'fn f() -> Int: { const x = 1; x }\n'],
    [
      5009,
      'fn f() -> Int: { let (a, b) = (1, 2); a + b }\n',
      'fn f() -> Int: { const (a, b) = (1, 2); a + b }\n',
    ],
    [
      5181,
      `${keeper}${each}fn all(rows: Array<Array<Int>>, k: Keeper): each(rows, fn(r): k->all.push(r))\n`,
      `${keeper}${each}fn all(rows: Array<Array<Int>>, k: Keeper): each(rows, fn(r): k->all.push(clone(r)))\n`,
    ],
    [
      5182,
      'fn later(f: fn() -> Int) -> fn() -> Int: f\n',
      'fn later(esc f: fn() -> Int) -> fn() -> Int: f\n',
    ],
    [
      5183,
      'fn size(esc xs: Array<Int>) -> Int: xs.length()\n',
      'fn size(xs: Array<Int>) -> Int: xs.length()\n',
    ],
    [
      5184,
      `${keeper}fn keep(mut esc xs: Array<Int>, k: Keeper): k->all.push(xs)\n`,
      `${keeper}fn keep(esc xs: Array<Int>, k: Keeper): k->all.push(xs)\n`,
    ],
    [5185, 'fn f(mut n: Int) -> Int: n\n', 'fn f(n: Int) -> Int: n\n'],
    [
      5188,
      `${sink}@Doc{"puts"}\nista fn put(self: Mine): ()\nista fn made() -> any(Sink): Mine{}\n`,
      `${sink}@Doc{"puts"}\nconfined ista fn put(self: Mine): ()\nista fn made() -> any(Sink): Mine{}\n`,
    ],
    [
      5230,
      'fn f() -> Array<Int>: { const xs = [1]; let ys = xs; ys.push(2); xs }\n',
      'fn f() -> Array<Int>: { const xs = [1]; let ys = clone(xs); ys.push(2); xs }\n',
    ],
    [
      5231,
      'fn pick(xs: Array<Int>, f: Bool) -> (Array<Int>, Array<Int>):\n  if f: (xs, clone(xs)) else: (clone(xs), xs)\nfn g():\n  let (a, b) = pick([1], true)\n  a.push(2)\n  _ = b\n',
      'fn pick(xs: Array<Int>, f: Bool) -> (Array<Int>, Array<Int>):\n  if f: (xs, clone(xs)) else: (clone(xs), xs)\nfn g():\n  let (a, b) = pick([1], true)\n  a = clone(a)\n  a.push(2)\n  _ = b\n',
    ],
    [
      5232,
      'fn f(xs: Array<Int>) -> (Array<Int>, Array<Int>): (xs, xs)\n',
      'fn f(xs: Array<Int>) -> (Array<Int>, Array<Int>): (xs, clone(xs))\n',
    ],
    [
      5233,
      'fn f() -> Array<Int>: { const xs = [1]; clone(xs) }\n',
      'fn f() -> Array<Int>: { const xs = [1]; xs }\n',
    ],
  ])('for %i rewrites the text so the diagnostic is gone', (code, text, fixed) => {
    expect(codesOf(text)).toContain(code);
    const [fix, ...others] = fixesIn(text);
    expect(others).toEqual([]);
    if (fix?.kind !== 'edits') {
      throw new Error(`No fix for ${code}.`);
    }
    expect(applyEdits(text, fix.edits)).toBe(fixed);
    expect(codesOf(fixed)).not.toContain(code);
  });

  it('for 5180 writes esc on the parameter, or keeps a clone where it is kept', () => {
    const text = `${keeper}fn keep(xs: Array<Int>, k: Keeper): k->all.push(xs)\n`;
    expect(codesOf(text)).toContain(5180);
    const fixed = fixesIn(text).map((fix) => fix.kind === 'edits' && applyEdits(text, fix.edits));
    expect(fixed).toEqual([
      `${keeper}fn keep(esc xs: Array<Int>, k: Keeper): k->all.push(xs)\n`,
      `${keeper}fn keep(xs: Array<Int>, k: Keeper): k->all.push(clone(xs))\n`,
    ]);
    for (const fixedText of fixed) {
      expect(codesOf(fixedText as string)).not.toContain(5180);
    }
  });

  it('declares const a let written after an annotation', () => {
    const text = 'fn f() -> Int: {\n  @Doc{"x"} let x = 1\n  x\n}\n';
    const [fix] = fixesIn(text);
    expect(fix?.kind === 'edits' && applyEdits(text, fix.edits)).toBe(text.replace('let', 'const'));
  });

  it("isn't offered for a let some of whose names change", () => {
    const text = 'fn f() -> Int: { let (a, b) = (1, 2); b = 3; a + b }\n';
    expect(codesOf(text)).toContain(5009);
    expect(fixesIn(text)).toEqual([]);
  });

  it('is offered only for the diagnostics the selection touches', () => {
    const text = 'fn f() -> Int: { let x = 1; x }\nfn g() -> Int: { let y = 2; y }\n';
    const { program, module } = mainProgram(text);
    const y = text.indexOf('y =');
    const fixes = quickFixesAt(program, module, { start: y, end: y + 1 });
    expect(fixes).toHaveLength(1);
    expect(fixes[0]?.kind === 'edits' && fixes[0].edits[0]?.span.start).toBe(
      text.lastIndexOf('let'),
    );
  });
});
