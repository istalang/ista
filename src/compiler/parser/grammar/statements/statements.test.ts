/**
 * Statement grammar (§7.1, §4.5, §11.1, §16, §17.1): every statement form, how `fn` and `async` at the
 * start of a statement are told apart, assignment targets, and one diagnostic per malformed
 * statement.
 */

import { describe, expect, it } from 'vitest';
import { reportedIn } from '../../../../foundation/diagnostics/diagnostic.test-kit.ts';
import {
  block,
  bodyOf,
  dumpClean,
  dumpOf,
  expressionStatement,
  ifThen,
  int,
  parseAs,
  readsAs,
} from '../../parse.test-kit.ts';

describe('variables', () => {
  it.each([
    ['let count = 0', '(VariableDeclaration isMutable [(NamePattern [count] [])] _ 0)'],
    ['const limit: Int = 50_000', `(VariableDeclaration [(NamePattern [limit] [])] ${int} 50000)`],
    [
      'let a, b = (1, "x")',
      '(VariableDeclaration isMutable [(NamePattern [a] []) (NamePattern [b] [])] _ (Tuple [1 "x"]))',
    ],
    [
      'let xs: Array<Int>= []',
      `(VariableDeclaration isMutable [(NamePattern [xs] [])] (NamedType [Array] [${int}]) (ArrayLiteral []))`,
    ],
  ])('parses %s', readsAs('statement'));
});

describe('destructuring declarations (§4.5)', () => {
  it.each([
    [
      'let (a, b), c = t',
      '(VariableDeclaration isMutable [(TuplePattern [(NamePattern [a] []) (NamePattern [b] [])]) (NamePattern [c] [])] _ t)',
    ],
    [
      'const Pair{first, second as s} = p',
      '(VariableDeclaration [(StructPattern (NamedType [Pair] []) [(BindFieldPattern first _) (BindFieldPattern second s)] _)] _ p)',
    ],
    [
      'const struct{first is (x, _)} = p',
      '(VariableDeclaration [(StructPattern _ [(NestedFieldPattern first (TuplePattern [(NamePattern [x] []) (WildcardPattern)]))] _)] _ p)',
    ],
    [
      'const _, max = pair',
      '(VariableDeclaration [(WildcardPattern) (NamePattern [max] [])] _ pair)',
    ],
  ])('parses %s', readsAs('statement'));
});

describe('assignments', () => {
  it.each([
    ['_ = startSomething()', '(Assignment [_] = (Call startSomething []))'],
    ['count += 1', '(Assignment [count] += 1)'],
    ['x[k] %= 2', '(Assignment [(Index x k)] %= 2)'],
    ['u->name = "x"', '(Assignment [(MemberAccess (Dereference -> u) name)] = "x")'],
    ['*u = v', '(Assignment [(Dereference * u)] = v)'],
    ['a, b = (b, a)', '(Assignment [a b] = (Tuple [b a]))'],
    ['type = 5', '(Assignment [type] = 5)'],
    ['t.0 = 1', '(Assignment [(TupleElement t 0)] = 1)'],
    ['(a, b), c = t', '(Assignment [(Tuple [a b]) c] = t)'],
    [
      'Pair{first: p.x, second} = q',
      '(Assignment [(StructLiteral (NamedType [Pair] []) [(FieldInitializer first (MemberAccess p x)) (FieldInitializer second _)])] = q)',
    ],
    [
      'struct{first: (a, b)} = q',
      '(Assignment [(StructLiteral _ [(FieldInitializer first (Tuple [a b]))])] = q)',
    ],
    [
      'Id{(v)} = id',
      '(Assignment [(StructLiteral (NamedType [Id] []) [(PositionalInitializer (Parenthesized v))])] = id)',
    ],
  ])('parses %s', readsAs('statement'));

  it('leaves a comma to an enclosing call when no assignment follows', () => {
    expect(dumpClean('statement', 'f(if a: x, y)')).toBe(
      expressionStatement(`(Call f [${ifThen('a', bodyOf('x'))} y])`),
    );
  });

  it('takes the targets after a one-line body within a call when an assignment follows', () => {
    expect(dumpClean('statement', 'g(if c: a, b = (b, a))')).toBe(
      expressionStatement(`(Call g [${ifThen('c', block('(Assignment [a b] = (Tuple [b a]))'))}])`),
    );
  });

  // A target stands after a comma as it stands first (§4.5): whatever the look ahead reads of the
  // tokens, a further target is the same tree as the same text written first, and reports nothing.
  it.each([
    'b',
    'self.x',
    'xs[i].f',
    '*p',
    't.0',
    't.0.1',
    't.0.1.x',
    '(b, c)',
    'Point{x, y}',
    'mod.Point{x: px}',
    'struct{x, y}',
    'Box<Int>{v}',
    'Box<Int?>{v}',
    'Box<Box<Int>>{v}',
    'Box<Array<Int>>{v}',
    'Box<Int | String>{v}',
    'Box<"low" | "high">{v}',
    'Box<fn(Int) -> Int>{v}',
    'Map<String, Int?>{m}',
  ])('takes %s as a further target as it takes it first', (target) => {
    const [head, tail] = ['(Assignment [', ' a] = v)'];
    const first = dumpClean('statement', `${target}, a = v`);
    expect(dumpClean('statement', `a, ${target} = v`)).toBe(
      `${head}a ${first.slice(head.length, -tail.length)}] = v)`,
    );
  });

  // What is no place is reported as none wherever it stands among the targets, the statement still
  // an assignment: the comma is never left to what encloses the statement.
  it.each([
    '"s"',
    'true',
    'none',
    '1.5',
    '-b',
    'not b',
    'b + c',
    'b ?? c',
    'b as Int',
    'x!',
    'b.c!.d',
    'b?[0]',
    'b?(0)',
    'x?.b',
    'f(1).x',
  ])('reports %s after a comma as no place, as it does first', (target) => {
    const spotted = (text: string): unknown => {
      const { node, rest, diagnostics, source } = parseAs('statement', text);
      return { kind: node.kind, rest, reported: reportedIn(source, diagnostics) };
    };
    expect(spotted(`a, ${target} = v`)).toEqual(spotted(`${target}, a = v`));
  });

  // A lambda is no target, and a bare one after the comma is not tried as one: the `:` of its head
  // reads as a body's to the look ahead (statement.ts `targetsAhead`).
  it.each(['fn x: x', 'fn(x): x', 'async fn(x) -> Int: x', 'xs.map fn x: x'])(
    'leaves the comma before the bare lambda %s',
    (lambda) => {
      const { node, rest } = parseAs('statement', `a, ${lambda} = v`);
      expect({ kind: node.kind, isLeft: rest > 0 }).toEqual({
        kind: 'ExpressionStatement',
        isLeft: true,
      });
    },
  );

  it('leaves the comma where the tokens after it read as no targets', () => {
    const { node, rest } = parseAs('statement', 'a, b c = 1');
    expect({ kind: node.kind, rest }).toEqual({ kind: 'ExpressionStatement', rest: 5 });
  });
});

describe('keyword statements', () => {
  it.each([
    ['return', '(Return _)'],
    ['return x + 1', '(Return (Binary x + 1))'],
    ['break', '(Break _)'],
    ['continue', '(Continue _)'],
    ['drop audit.record(event)', '(Drop (Call (MemberAccess audit record) [event]))'],
    [
      'for key, value in m: use(key)',
      `(For _ [(NamePattern [key] []) (NamePattern [value] [])] m ${bodyOf('(Call use [key])')})`,
    ],
    ['while pending: wait()', `(While _ pending ${bodyOf('(Call wait [])')})`],
  ])('parses %s', readsAs('statement'));
});

describe('fn and async at the start of a statement', () => {
  it.each([
    [
      'fn add(a: Int, b = 1): a + b',
      `(FunctionDeclaration _ add [] [(Parameter _ a _ ${int} _) (Parameter _ b _ _ 1)] isLocal _ ${bodyOf('(Binary a + b)')})`,
    ],
    [
      'ista async fn f() -> Int: await g()',
      `(FunctionDeclaration ista async _ f [] [] isLocal ${int} ${bodyOf('(Await (Call g []))')})`,
    ],
    ['fn(x): x * 2', '(ExpressionStatement (Lambda _ [(Parameter _ x _ _ _)] _ (Binary x * 2)))'],
    [
      'async fn(msg): await handle(msg)',
      '(ExpressionStatement (Lambda async _ [(Parameter _ msg _ _ _)] _ (Await (Call handle [msg]))))',
    ],
    ['fn x: x > 0', '(ExpressionStatement (Lambda _ [(Parameter _ x _ _ _)] _ (Binary x > 0)))'],
    ['struct{value: 1}', '(ExpressionStatement (StructLiteral _ [(FieldInitializer value 1)]))'],
  ])('parses %s', readsAs('statement'));
});

describe('loop labels and compound assignments', () => {
  it.each([
    [
      'outer: for x in xs: break outer',
      '(For outer [(NamePattern [x] [])] xs (Block [(Break outer)]))',
    ],
    ['outer: while c: continue outer', '(While outer c (Block [(Continue outer)]))'],
    ['hold(x)', '(ExpressionStatement (Call hold [x]))'],
    [
      'transient let memo: Map<Int, Int> = [:]',
      '(VariableDeclaration isTransient isMutable [(NamePattern [memo] [])] (NamedType [Map] [(NamedType [Int] []) (NamedType [Int] [])]) (MapLiteral []))',
    ],
    ['transient = 1', '(Assignment [transient] = 1)'],
    ['transient(x)', '(ExpressionStatement (Call transient [x]))'],
    ['x **= 2', '(Assignment [x] **= 2)'],
    ['x >>= 1', '(Assignment [x] >>= 1)'],
  ])('parses %s', readsAs('statement'));

  it('parses what follows a misplaced label as the statement', () => {
    expect(dumpOf(parseAs('statement', 'outer: x = 1'))).toBe('(Assignment [x] = 1)');
  });

  // A body's parse must not depend on what follows it, which incremental parsing reuses it across.
  it.each([
    ['at the end of the text', 'outer:'],
    ['before another line', 'outer:\nx'],
  ])('parses a label ending its line %s as one dangling', (_, text) => {
    const parsed = parseAs('statement', text);
    expect([dumpOf(parsed), parsed.diagnostics.map(({ code }) => code)]).toEqual([
      '!',
      [2130, 2010],
    ]);
  });
});
