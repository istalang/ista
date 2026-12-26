/**
 * Completion scenarios TY, IM of docs/work/done/completion/ (type positions; imports), one test each.
 * A test named `<ID> <title>` pinned with `fails` is a scenario the server does not meet yet
 * (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: 'type',
    title: 'TY-01 Parameter type',
    src: ['fn g(a: ‸', 'fn g(a: Int, b: ‸'],
    expect: {
      has: [
        'Int',
        'String',
        'Pair',
        'Color',
        'Array',
        'Map',
        'Future',
        'Id',
        'time',
        'fn',
        'async',
        'true',
        'false',
      ],
      lacks: ['plus', 'paint', 'Red', 'Approved', 'let', 'if', 'none', 'while'],
    },
  },
  {
    place: 'type',
    title: 'TY-02 Return type',
    src: ['fn g() -> ‸', 'ista async fn g() -> ‸'],
    expect: { has: ['Int', 'Pair', 'Future'], lacks: ['plus', 'let', 'Red'] },
  },
  {
    place: 'type',
    title: 'TY-02b Return type, opened by typing > of ->',
    src: ['fn g() ->‸'],
    trigger: '>',
    expect: { has: ['Int', 'Pair'], lacks: ['plus', 'let'] },
  },
  {
    place: 'type',
    title: 'TY-03 Annotated local',
    src: ['  let x: ‸', '  const x: ‸'],
    expect: { has: ['Int', 'Pair', 'Array'], lacks: ['xs', 'plus', 'let', 'Red'] },
  },
  {
    place: 'type',
    title: 'TY-04 Struct field type',
    src: ['struct S:\n  a: ‸', 'struct S { a: Int, b: ‸'],
    expect: { has: ['Int', 'Pair', 'Array'], lacks: ['plus', 'Red', 'let'] },
  },
  {
    place: 'type',
    title: 'TY-05 Type argument',
    src: ['  let x: Array<‸', '  let x: Map<String, ‸', '  let x: Map<‸'],
    expect: { has: ['Int', 'Pair', 'Array'], lacks: ['xs', 'plus', 'let'] },
  },
  {
    place: 'type',
    title: 'TY-06 Tuple, optional and function types',
    src: [
      '  let x: (Int, ‸',
      '  let x: fn(‸',
      '  let x: fn(Int) -> ‸',
      '  let x: async fn(Int) -> ‸',
    ],
    expect: { has: ['Int', 'Pair'], lacks: ['xs', 'plus', 'let'] },
  },
  {
    place: 'type',
    title: 'TY-07 Anonymous struct type',
    src: ['  let x: { sku: ‸', '  let x: struct { sku: ‸', '  let x: Array<{ sku: String, qty: ‸'],
    expect: { has: ['Int', 'Pair'], lacks: ['xs', 'plus', 'let'] },
  },
  {
    place: 'type',
    title: 'TY-08 Type parameters in scope',
    src: ['fn g<T>(x: ‸', 'fn g<A, B>(x: A) -> ‸', 'struct Box2<T>:\n  v: ‸'],
    expect: { has: [], anyOf: ['T', 'A'] },
  },
  {
    place: 'type',
    title: 'TY-09 Type parameters out of scope',
    src: ['fn g<T>(x: T) -> Int: 1\nfn h(x: ‸'],
    expect: { lacks: ['T'] },
  },
  {
    place: ['type', 'grammar'],
    title: 'TY-10 Type parameter in the body of a generic',
    src: ['fn g<T>(x: T) -> Int:\n  let y: ‸', 'fn g<T>(x: T) -> Int:\n  let y = ‸'],
    expect: { has: ['T'] },
  },
  {
    place: 'member',
    title: 'TY-11 Qualified type',
    src: ['fn g(a: time.‸', 'fn h():\n  let x: time.‸'],
    trigger: '.',
    expect: { has: ['Time', 'Duration'], lacks: ['delay', 'now'] },
  },
  {
    place: 'type',
    title: 'TY-12 Alias target',
    src: ['type Other = ‸'],
    expect: { has: ['Int', 'Pair'], lacks: ['plus', 'Red', 'let'] },
  },
  {
    place: 'type',
    title: 'TY-13 Trait object',
    src: ['fn g(a: any ‸', 'fn g(a: Array<any ‸'],
    expect: { has: ['Shape', 'Pair'], lacks: ['plus', 'let'] },
  },
  {
    place: 'type',
    title: 'TY-14 Explicit type arguments at a call',
    src: ['  let q = Inbox.create<‸', '  let j = json.parse<‸'],
    expect: { has: ['Int', 'Pair'], lacks: ['xs', 'plus', 'let'] },
  },
  {
    place: 'type',
    title: 'TY-15 new takes a shared struct',
    src: ['  let x = new ‸', '  const x = new ‸'],
    expect: { has: ['Lease', 'Shared'], lacks: ['Pair', 'Color', 'plus', 'xs', 'let'] },
  },
  {
    place: 'type',
    title: 'TY-16 Self in a trait',
    src: ['trait Zero:\n  fn zero() -> ‸'],
    expect: { has: ['Self'] },
  },
  {
    place: 'type',
    title: 'TY-16b No Self in a method',
    src: ['fn Pair.sum2(self: ‸'],
    expect: { has: ['Pair'], lacks: ['Self'] },
  },
  {
    place: 'import',
    title: 'IM-01 Names before the path',
    src: ["from '/std/time' import ‸"],
    expect: { has: ['Time', 'Duration', 'delay'], lacks: ['plus', 'Pair', 'let', '_hidden'] },
  },
  {
    place: 'import',
    title: 'IM-02 Another name after a comma',
    src: ["from '/std/time' import Time, ‸"],
    expect: { has: ['Duration'], lacks: ['Time', 'plus'] },
  },
  {
    place: 'import',
    title: 'IM-03 Direction after the path',
    src: ["from '/std/time' ‸"],
    expect: { exact: ['import', 'export'] },
  },
  {
    place: 'import',
    title: 'IM-04 Nothing after imported names',
    src: ["from '/std/time' import Duration ‸", "from '/std/time' import Duration, Time ‸"],
    expect: { none: true },
  },
  {
    place: 'import',
    title: 'IM-04b Word after *',
    src: ["from '/std/time' import * ‸"],
    expect: { exact: ['as'] },
  },
  {
    place: 'import',
    title: 'IM-05 Alias name',
    src: ["from '/std/time' import * as ‸"],
    expect: { none: true },
  },
  {
    place: 'importPath',
    title: 'IM-06 Module specifier',
    src: ["from '/std/‸' import x", { src: 'from "/std/‸" import * as m', trigger: '/' }],
    trigger: '/',
    expect: { has: ['time', 'json', 'inbox', 'futures'], lacks: ['plus', 'let', 'testing'] },
  },
  {
    place: 'importPath',
    title: 'IM-07 Relative specifier',
    src: ["from './‸' import x"],
    trigger: '/',
    expect: { lacks: ['plus', 'let'], nonEmpty: true },
  },
  {
    place: 'grammar',
    title: 'IM-08 Imported names are in scope',
    src: ["from '/std/time' import delay\nfn g():\n  ‸"],
    expect: { has: ['delay'], lacks: ['now'] },
  },
];

describeScenarios('completion scenarios TY, IM', scenarios);
