/**
 * How items show beyond their names: which one the list opens on, the order of an enum's
 * variants, and what accepting a callable, a variant or an annotation writes, as the text around
 * the cursor decides.
 */

import { describe, expect, it, vi } from 'vitest';
import { completedAt, programAt } from '../../language-service.test-kit.ts';
import { checkedModule } from '../../reading/checked-module.ts';
import { completionsAt } from '../index.ts';
import type { Completion } from './item.ts';
import { ranksBefore } from './rank.ts';

const declarations = [
  "from '/std/json' import JsonSkip",
  'enum Color { Red, Green, Blue }',
  'enum Decision { Approved, Rejected(by: String) }',
  'struct Note:',
  '  reason: String',
  'fn Color.mixed() -> Color: Color.Red',
  'fn pl(a: Int) -> Int: a',
  '',
];

/** The completions at the cursor in `lines`, in the order the list shows them. */
function listed(...lines: readonly string[]): readonly Completion[] {
  return completedAt(...declarations, ...lines).toSorted((a, b) => (ranksBefore(a, b) ? -1 : 1));
}

function preselected(...lines: readonly string[]): string | undefined {
  return listed(...lines).find(({ preselect }) => preselect)?.name;
}

function namesAmong(names: readonly string[], ...lines: readonly string[]): readonly string[] {
  return listed(...lines)
    .map(({ name }) => name)
    .filter((name) => names.includes(name));
}

function insertOf(name: string, ...lines: readonly string[]) {
  const item = listed(...lines).find((each) => each.name === name);
  return item && { insert: item.insert, next: item.next };
}

describe("a function's result", () => {
  /** The list at the cursor of `lines`, and the results its checker was asked for. */
  function listedAsking(...lines: readonly string[]) {
    const { program, module, offset } = programAt(...declarations, ...lines);
    const checked = checkedModule(program, module);
    if (checked === undefined) {
      throw new Error('The module at the cursor is checked.');
    }
    const asked = vi.spyOn(checked.checker, 'resultOf');
    return { items: completionsAt(program, module, offset).items, asked };
  }

  it('is asked of no function where no type is expected, until an item is shown', () => {
    const { items, asked } = listedAsking('fn t():', '  ‸');
    expect(items.map(({ name }) => name)).toContain('pl');
    expect(asked).not.toHaveBeenCalled();
    expect(items.find(({ name }) => name === 'pl')?.describe?.()).toEqual({
      detail: 'fn pl(a: Int) -> Int',
    });
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it('is asked where a type is expected, to rank what fits', () => {
    const { items, asked } = listedAsking('fn t() -> Int:', '  let n: Int = ‸');
    expect(asked).toHaveBeenCalled();
    expect(items.find(({ name }) => name === 'pl')?.rank?.fitsExpected).toBe(true);
  });
});

describe('the item a list opens on', () => {
  it('is the first fitting local or module item', () => {
    expect(preselected('fn t(col: Color):', '  let c: Color = ‸')).toBe('col');
    expect(preselected('fn t():', '  let c: Color = ‸')).toBe('Red');
  });

  it('is none where only prelude or imported items fit', () => {
    expect(preselected('fn t() -> Note:', '  Note{reason: ‸}')).toBeUndefined();
    expect(
      preselected('fn t(r: Result<Int, String>) -> Int:', '  if r is ‸', '  0'),
    ).toBeUndefined();
  });
});

describe("an enum's variants", () => {
  it('rank in the order their enum declares them', () => {
    expect(namesAmong(['Red', 'Green', 'Blue'], 'fn t():', '  let c: Color = ‸')).toEqual([
      'Red',
      'Green',
      'Blue',
    ]);
    expect(
      namesAmong(['Ok', 'Err'], 'fn t(r: Result<Int, String>) -> Int:', '  if r is ‸', '  0'),
    ).toEqual(['Ok', 'Err']);
    expect(
      namesAmong(['Red', 'Green', 'Blue'], 'fn t(c: Color?) -> Int:', '  if c is ‸', '  0'),
    ).toEqual(['Red', 'Green', 'Blue']);
  });

  it('rank after the rest once another case takes them, never for the case being written', () => {
    const cases = ['fn t(c: Color) -> Int:', '  match c:', '    case Color.Red: 1'];
    const colors = ['Red', 'Green', 'Blue'];
    expect(namesAmong(colors, ...cases, '    case ‸')).toEqual(['Green', 'Blue', 'Red']);
    expect(namesAmong(colors, ...cases, '    case Green‸')).toEqual(['Green', 'Blue', 'Red']);
    expect(namesAmong(colors, ...cases, '    case Gre‸en | Color.Blue: 2')).toEqual([
      'Green',
      'Red',
      'Blue',
    ]);
  });

  it("come before the enum's statics after its name", () => {
    expect(namesAmong(['Red', 'Green', 'Blue', 'mixed'], 'fn t():', '  Color.‸')).toEqual([
      'Red',
      'Green',
      'Blue',
      'mixed',
    ]);
  });
});

describe('what accepting an item writes', () => {
  it("opens a function's or a variant's call unless the same line already opens it", () => {
    const nothing = { insert: undefined, next: undefined };
    const call = { insert: { kind: 'snippet', snippet: 'pl($0)' }, next: 'signatureHelp' };
    expect(insertOf('pl', 'fn t():', '  pl‸', '  (1, 2)')).toEqual(call);
    expect(insertOf('pl', 'fn t():', '  pl‸(1)')).toEqual(nothing);
    expect(insertOf('pl', 'fn t():', '  ‸(1)')).toEqual(nothing);
    const built = { insert: { kind: 'snippet', snippet: 'Rejected($0)' }, next: 'signatureHelp' };
    expect(insertOf('Rejected', 'fn t():', '  Decision.‸', '  {', '    1', '  }')).toEqual(built);
    const taken = { insert: { kind: 'snippet', snippet: 'Rejected($0)' }, next: 'completion' };
    expect(insertOf('Rejected', 'fn t(d: Decision):', '  match d:', '    case Rej‸')).toEqual(
      taken,
    );
  });

  it('asks for the fields next after a variant qualified in a pattern', () => {
    const taken = { insert: { kind: 'snippet', snippet: 'Rejected($0)' }, next: 'completion' };
    const cases = ['fn t(d: Decision):', '  match d:'];
    expect(insertOf('Rejected', ...cases, '    case Decision.Rej‸')).toEqual(taken);
  });

  it("writes an argument's label alone where its `:` already follows", () => {
    const decls = 'enum Verdict { Approved, Rejected(by: String, reason: String = "none") }';
    const called = insertOf(
      'reason:',
      decls,
      'fn t() -> Verdict: Verdict.Rejected(by: "x", rea‸: "r")',
    );
    expect(called).toEqual({ insert: { kind: 'text', text: 'reason' }, next: undefined });
    const cases = [decls, 'fn t(v: Verdict) -> Int:', '  match v:'];
    expect(insertOf('reason:', ...cases, '    case Rejected(rea‸: "r"): 1')).toEqual({
      insert: { kind: 'text', text: 'reason' },
      next: undefined,
    });
  });

  it('ranks first the functions and constructors a function value expected fits (§6.4)', () => {
    const decls = [
      'enum Choice { Plain, Other(n: Int), Picked(by: String, why: String = "") }',
      'fn shout(s: String) -> Choice: Choice.Picked(s)',
      'fn count(n: Int) -> Choice: Choice.Other(n)',
    ];
    const fitting = (...lines: readonly string[]) =>
      listed(...decls, ...lines)
        .filter(({ rank }) => rank?.fitsExpected === true)
        .map(({ name }) => name);
    expect(fitting('const r: fn(String) -> Choice = Choice.‸')).toEqual(['Picked']);
    expect(fitting('const r: fn(String) -> Choice = ‸')).toEqual(
      expect.arrayContaining(['Picked', 'shout']),
    );
    expect(fitting('const r: fn(String) -> Choice = ‸')).not.toContain('count');
  });

  it('ranks a function value as checking fits it: by its mark, its result into a future', () => {
    const decls = [
      'enum Wrap { W(n: Int) }',
      'ista fn istaWork(x: Int) -> Int: x',
      'fn plainWork(x: Int) -> Int: x',
      'fn run(f: fn(Int) -> Int) -> Int: f(1)',
      'ista fn later(f: ista async fn(Int) -> Int) -> Int: 1',
      'ista fn wrapped(f: ista async fn(Int) -> Wrap) -> Int: 1',
    ];
    const fitting = (...lines: readonly string[]) =>
      listed(...decls, ...lines)
        .filter(({ rank }) => rank?.fitsExpected === true)
        .map(({ name }) => name);
    const simple = fitting('ista fn caller() -> Int: run(‸)');
    expect(simple).toContain('plainWork');
    expect(simple).not.toContain('istaWork');
    expect(fitting('ista fn caller() -> Int: later(‸)')).toEqual(
      expect.arrayContaining(['plainWork', 'istaWork']),
    );
    expect(fitting('ista fn caller() -> Int: wrapped(‸)')).toContain('W');
  });

  it('ranks no function whose context the expected function type does not give (§6.1)', () => {
    const decls = [
      'fn bare(a: Int) -> Int: a',
      'fn reads(a: Int) using{view: Int} -> Int: view + a',
    ];
    const fitting = listed(...decls, 'const h: fn(Int) -> Int = ‸')
      .filter(({ rank }) => rank?.fitsExpected === true)
      .map(({ name }) => name);
    expect(fitting).toContain('bare');
    expect(fitting).not.toContain('reads');
  });

  it('ranks a function where a confined function is expected, as checking gives one (§6.4)', () => {
    const decls = [
      'fn plain(a: Int) -> Int: a',
      'fn text(a: String) -> Int: 1',
      'fn give(f: confined fn(Int) -> Int) -> Int: 1',
    ];
    const fitting = (...lines: readonly string[]) =>
      listed(...decls, ...lines)
        .filter(({ rank }) => rank?.fitsExpected === true)
        .map(({ name }) => name);
    for (const site of ['const n = give(f: ‸)', 'const n = give(‸)']) {
      expect(fitting(site)).toContain('plain');
      expect(fitting(site)).not.toContain('text');
    }
  });

  it('writes a function or a variant alone where a function value is expected (§6.4)', () => {
    const nothing = { insert: undefined, next: undefined };
    expect(insertOf('pl', 'fn t(xs: Array<Int>):', '  _ = xs.map(p‸)')).toEqual(nothing);
    expect(insertOf('pl', 'const f: fn(Int) -> Int = p‸')).toEqual(nothing);
    expect(insertOf('Rejected', 'const r: fn(String) -> Decision = Decision.‸')).toEqual(nothing);
    expect(insertOf('Rejected', 'const r: fn(String) -> Decision = Rej‸')).toEqual(nothing);
    const call = { insert: { kind: 'snippet', snippet: 'pl($0)' }, next: 'signatureHelp' };
    expect(insertOf('pl', 'fn t() -> Int: p‸')).toEqual(call);
  });

  it("opens an annotation's braces where its struct has fields", () => {
    const braces = { insert: { kind: 'snippet', snippet: 'Note{$0}' }, next: 'completion' };
    expect(insertOf('Note', '@‸', 'fn g(): 1')).toEqual(braces);
    expect(insertOf('JsonSkip', '@‸', 'fn g(): 1')).toEqual({ insert: undefined, next: undefined });
  });
});
