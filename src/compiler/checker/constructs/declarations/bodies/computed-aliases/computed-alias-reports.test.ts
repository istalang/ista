/**
 * What a failing computed alias says (§4.6): a cycle names every link and is the same in every
 * order of the declarations, nothing untrue is reported beside it, a result outside what a use
 * may hold names what it is outside of, and an alias computed from itself at a grown argument is
 * the endless instantiation by whatever route its function names the growing use.
 */

import { describe, expect, it } from 'vitest';
import { reportedMessages } from '../../../../check.test-kit.ts';

/** Each message of the module `declarations` make, in one order, whichever line they stand on. */
const said = (declarations: readonly string[]) =>
  reportedMessages(...declarations).messages.toSorted();

describe('a cycle through a computed alias', () => {
  const constant = 'const c: K? = none';
  const rest = [
    'fn used() -> Int:\n  if c == none: 1 else: 2',
    'fn k() -> Type:\n  if used() == 1: return Type.of<Int>()\n  Type.of<String>()',
    'type K = k()',
    'fn uk(x: K): ()',
  ];

  it('reports the same with a constant of its type first or last', () => {
    expect(said([constant, ...rest])).toEqual(said([...rest, constant]));
  });

  const through = [
    'trait Shows { fn show(self: Self) -> Int }',
    'struct S1 { n: Int }',
    'fn show(self: S1) -> Int:\n  const x: Array<H> = []\n  x.length()',
    'fn i() -> Type:\n  const v: any(Shows) = S1{n: 1}\n  if v.show() == 0: return Type.of<Int>()\n  Type.of<String>()',
    'type H = i()',
    'fn uh(x: H): ()',
  ];

  it('names the same links through a witness in either order', () => {
    expect(said(through)).toEqual(said(through.toReversed()));
  });

  it('names a generic function it passes through', () => {
    const messages = said([
      'struct Row { id: Int }',
      'fn f<R: {}>() -> Type:\n  used<R>()\n  Type.of<Int>()',
      'fn used<R: {}>():\n  const x: Array<I<R>> = []',
      'type I<R: {}> = f<R>()',
      'fn u(x: I<Row>): ()',
    ]);
    expect(messages.join('\n')).toContain("'used'");
  });

  it('does not ask a function for the return type it declares', () => {
    const messages = said([
      'fn e() -> Array<E>: []',
      'fn f() -> Type:\n  const n = e()\n  Type.of<Int>()',
      'type E = f()',
    ]);
    expect(messages.join('\n')).not.toContain('needs a declared return type');
  });
});

it('a result of a kind a use may not hold is reported with what it is not', () => {
  const messages = said([
    'fn mk<T>() -> Type: Type.of<T>()',
    'type Free<T> = mk<T>()',
    'fn f(x: Free<Future<Int, Live>>): ()',
  ]);
  expect(messages.join('\n')).not.toContain('not ,');
});

/** `declarations` in each rotation, and each of those reversed: every one first and last once. */
function orders(declarations: readonly string[]): readonly (readonly string[])[] {
  const rotated = declarations.map((_, at) => [
    ...declarations.slice(at),
    ...declarations.slice(0, at),
  ]);
  return [...rotated, ...rotated.map((each) => each.toReversed())];
}

const keys = (name: string, test: string) =>
  [
    `fn ${name}<R: {}>() -> Type:`,
    '  let keys: Array<Type> = []',
    '  for K in keyof(R):',
    `    if ${test}: keys.push(Type.literal(K))`,
    '  Type.union(keys)',
  ].join('\n');

describe.each([
  {
    shape: 'the concrete signature of a function it calls',
    links: "by 'made', which needs 'helper', which needs 'Keys<Row>'",
    declarations: [
      'fn helper(key: Keys<Row>?) -> Int: 1',
      keys('made', 'helper(none) == 1'),
      'type Keys<R: {}>: keyof(R) = made<R>()',
      'struct Row { id: Int }',
      'fn use(key: Keys<Row>): ()',
    ],
  },
  {
    // The call in `made` instantiates the signature, in no entry of `helper`'s own.
    shape: 'a generic signature',
    links: "by 'made', which needs 'Keys<Row>'",
    declarations: [
      'fn helper<R: {}>(key: Keys<R>?) -> Int: 1',
      keys('made', 'helper<R>(none) == 1'),
      'type Keys<R: {}>: keyof(R) = made<R>()',
      'struct Row { id: Int }',
      'fn use(key: Keys<Row>): ()',
    ],
  },
  {
    shape: 'its own body',
    links: "by 'made', which needs 'Keys<Row>'",
    declarations: [
      'fn made<R: {}>() -> Type:\n  const mine: Array<Keys<R>> = []\n  for K in keyof(R):\n    if mine.length() == 0: return Type.literal(K)\n  Type.union([])',
      'type Keys<R: {}>: keyof(R) = made<R>()',
      'struct Row { id: Int }',
      'fn use(key: Keys<Row>): ()',
    ],
  },
  {
    shape: "a constant of the alias's type",
    links: "by 'made', which needs 'first', which needs 'Keys<Row>'",
    declarations: [
      'const first: Keys<Row> = "id"',
      keys('made', 'first == "id"'),
      'type Keys<R: {}>: keyof(R) = made<R>()',
      'struct Row { id: Int }',
      'fn use(key: Keys<Row>): ()',
    ],
  },
  {
    shape: 'another alias computing it back',
    links: "by 'made', which needs 'Others<Row>', which needs 'others', which needs 'Keys<Row>'",
    declarations: [
      'fn made<R: {}>() -> Type:\n  const other: Array<Others<R>> = []\n  for K in keyof(R):\n    if other.length() == 0: return Type.literal(K)\n  Type.union([])',
      'fn others<R: {}>() -> Type:\n  const other: Array<Keys<R>> = []\n  for K in keyof(R):\n    if other.length() == 0: return Type.literal(K)\n  Type.union([])',
      'type Keys<R: {}>: keyof(R) = made<R>()',
      'type Others<R: {}>: keyof(R) = others<R>()',
      'struct Row { id: Int }',
      'fn use(key: Keys<Row>): ()',
    ],
  },
  {
    shape: 'a field of the struct it reads',
    links: "by 'made', which needs 'Row', which needs 'Keys<Row>'",
    declarations: [
      'struct Mark',
      'struct Row:\n  @Mark\n  id: Int\n  key: Keys<Row>',
      keys('made', 'annotation<Mark, R, K>() != none'),
      'type Keys<R: {}>: keyof(R) = made<R>()',
      'fn use(key: Keys<Row>): ()',
    ],
  },
])('a cycle through $shape', ({ declarations, links }) => {
  const [first = [], ...others] = orders(declarations).map(said);

  it('names each link', () => {
    expect(first.filter((message) => message.includes(links))).not.toEqual([]);
  });

  it('is reported alike whichever declaration is checked first', () => {
    for (const other of others) {
      expect(other).toEqual(first);
    }
  });
});

describe('an alias computed from itself at a grown argument', () => {
  const endless = "'grows' would need endlessly many instantiations";
  const routes = {
    'a value held': 'Array<Grow<Array<T>>>',
    'a function type': 'fn(Grow<Array<T>>) -> Int',
    "another use's argument": 'Id<Grow<Array<T>>>',
    'a case of a type match': 'Via<T>',
    'an associated type': 'Has<T>.Data',
    'a field of a struct': 'Hold<T>',
  };
  const beside = [
    'fn id<T>() -> Type: Type.of<T>()',
    'type Id<T> = id<T>()',
    'type Via<T> = match T:\n  case String: Int\n  case _: Array<Grow<Array<T>>>',
    'struct Has<T>:\n  marker: Int\n  type Data = match T:\n    case String: Int\n    case _: Array<Grow<Array<T>>>',
    'struct Hold<T>:\n  inner: Array<Grow<Array<T>>>',
    'type Grow<T> = grows<T>()',
    'fn use(value: Grow<Int>): ()',
  ];

  it.each(Object.entries(routes))('is the endless instantiation through %s', (_, named) => {
    const messages = said([`fn grows<T>() -> Type: Type.of<${named}>()`, ...beside]);
    expect(messages.filter((message) => message.includes(endless))).not.toEqual([]);
  });
});
