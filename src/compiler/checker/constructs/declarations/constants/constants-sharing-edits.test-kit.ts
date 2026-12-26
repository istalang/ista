/**
 * A workspace of constants sharing the functions their calls reach, across modules, and the edits
 * a test toggles in it: each switch changes one declaration something a constant runs reads.
 */

/** Each switch is one edit a module may hold or not. */
type On = (name: string) => boolean;
export const names = [
  'konst',
  'deflt',
  'field',
  'order',
  'overload',
  'witness',
  'body',
  'lambda',
  'annot',
  'anyv',
  'pad',
  'gen',
  'context',
  'alias',
  'variant',
  'broke',
  'extraConv',
  'move',
  'padT',
  'padU',
  'padLib',
  'split',
  'renamed',
  'lam',
  'gone',
];

const kModule = (on: On): string =>
  `${on('pad') ? '# padded\n\n' : ''}const base = ${on('konst') ? 2 : 1}\n`;

const tModule = (on: On): string => `${on('padT') ? '\n# t moved\n\n' : ''}from '/pkg/k' import base
from '/std/json' import Encodable
struct Tag:
  t: String
struct Row:
  ${on('order') ? 'y: Int = 4\n  ' : ''}@Tag{t: "${on('annot') ? 'new' : 'old'}"}
  x: Int = base + ${on('deflt') ? 100 : 10}
  ${on('order') ? '' : 'y: Int = 4\n  '}${on('field') ? 'z: Int = 6' : ''}
enum Kind:
  A
  B
  ${on('variant') ? 'C' : ''}
trait Named { fn name(self: Self) -> String }
fn name(self: Row) -> String: "${on('witness') ? 'ROW' : 'row'}"
fn name(self: Int) -> String: "int"
type Id = ${on('alias') ? 'String' : 'Int'}
struct Held:
  value: any(Encodable)
`;

const wModules = (on: On): Readonly<Record<string, string>> =>
  on('split') ? { w: `\n\nfn helper(n: Int) -> Int: n * ${on('body') ? 3 : 2}\n` } : {};

const uModule = (
  on: On,
): string => `${on('padU') ? '\n\n# u moved\n' : ''}from '/pkg/t' import Row, Named, Tag, Kind, Held, name
${on('split') ? "from '/pkg/w' import helper\n" : ''}${on('split') ? '' : `fn helper(n: Int) -> Int: n * ${on('body') ? 3 : 2}`}
fn pick(n: Int | String) -> Int: 1
${on('overload') ? 'fn pick(n: Int) -> Int: 2' : ''}
fn called<T: Named>(v: T) -> String: v.name()
fn shown(v: any(Named)) -> String: v.name()
fn pair<T>(v: T) -> Array<T>: ${on('gen') ? '[v, clone(v), clone(v)]' : '[v, clone(v)]'}
fn isOne<T>(h: Held) -> Bool:
  match h.value:
    case T: true
    case _: false
fn which(h: Held) -> Int:
  if isOne<Int>(h):
    return ${on('anyv') ? 11 : 1}
  if isOne<String>(h):
    return 2
  ${on('extraConv') ? 'if isOne<Bool>(h):\n    return 4' : ''}
  3
`;

/** The function the value `maker` gives names. */
const multiplier = (on: On): string => (on('lam') ? 'doubled' : 'tripled');

const libModule = (
  on: On,
): string => `${on('padLib') ? '# lib\n\n\n' : ''}from '/pkg/t' import Row, Named, Tag, Kind, Held, name, Id
from '/pkg/u' import pick, called, shown, pair, which
from '/pkg/${on('split') ? 'w' : 'u'}' import helper
fn rows(n: Int) -> Array<Row>: pair(Row{x: helper(n)})
fn plain(n: Int) -> Array<Row>: pair(Row{})
fn texts(n: Int) -> Array<String>: [called(Row{}), shown(Row{}), shown(n), called(n)]
fn nums(n: Int) -> Array<Int>: [1, 2, 3].map(fn(v: Int) -> Int: v + helper(n) ${on('lambda') ? '+ 1' : ''})
fn picked(n: Int) -> Int: ${on('renamed') ? 'chosen' : 'pick'}(n)
fn ${on('renamed') ? 'chosen' : 'unused'}(n: Int) -> Int: pick(n) + 1
fn maker(n: Int) -> fn(Int) -> Int: ${multiplier(on)}
fn doubled(n: Int) -> Int: helper(n) * 2
fn tripled(n: Int) -> Int: helper(n) * 3
fn applied(g: fn(Int) -> Int) -> Int: g(5)
fn anys(n: Int) -> Array<Int>: [which(Held{value: n}), which(Held{value: "s"}), which(Held{value: true})]
fn kind(n: Int) -> Kind: if n == 1: Kind.A else: Kind.B
fn ids(n: Int) -> Array<Id>: ${on('alias') ? '["i"]' : '[n]'}
fn keys(n: Int) -> Array<String>: [for K in keyof Row: annotation<Tag, Row, K>()?.t ?? K]
${on('broke') ? 'fn bad(n: Int) -> Int: n + "x"\nfn risky(n: Int) -> Int: bad(n)' : 'fn risky(n: Int) -> Int: helper(n)'}
`;

const mainModule = (
  on: On,
): string => `from '/pkg/lib' import rows, plain, texts, nums, picked, anys, kind, ids, keys, risky, maker, applied
const made = maker(1)
const used = applied(made)
${on('gone') ? '' : 'const z = applied(maker(2))\n'}const a = rows(1)
const b = plain(1)
const c = texts(1)
const d = nums(1)
const e = picked(1)
const f = anys(1)
const g = kind(1)
const h = ids(1)
const i = keys(1)
const j = risky(1)
${on('move') ? '' : 'const l = nums(2)\nconst m = texts(2)\n'}`;

const otherModule =
  (): string => `from '/pkg/lib' import rows, plain, texts, nums, picked, anys, keys, risky
const q = rows(2)
const r = anys(2)
const s = keys(2)
const t = risky(2)
const v = nums(3)
`;

/** The workspace's modules with the switches `on` says. */
export const build = (on: On): Readonly<Record<string, string>> => ({
  k: kModule(on),
  t: tModule(on),
  ...wModules(on),
  u: uModule(on),
  lib: libModule(on),
  main: mainModule(on),
  other: otherModule(),
});
