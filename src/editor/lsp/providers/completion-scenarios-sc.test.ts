/**
 * Completion scenarios SC of docs/work/done/completion/ (scope), one test each.
 * A test named `<ID> <title>` pinned with `fails` is a scenario the server does not meet yet
 * (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: 'grammar',
    title: 'SC-01 Parameters',
    src: ['  ‸'],
    expect: {
      has: ['xs', 'p', 'po', 'cfg', 'd', 'o', 'l', 'u', 'm', 'n', 'col', 'r'],
      unique: true,
    },
  },
  {
    place: 'grammar',
    title: 'SC-02 Locals declared above',
    src: ['  let a = 1\n  const b = 2\n  const (c, d2) = (1, 2)\n  ‸'],
    expect: { has: ['a', 'b', 'c', 'd2'] },
  },
  {
    place: 'grammar',
    title: 'SC-03 Locals declared below',
    src: ['  ‸\n  let later = 1\n  later'],
    expect: { lacks: ['later'] },
  },
  {
    place: 'grammar',
    title: 'SC-04 The variable being declared',
    src: ['  let y = ‸', '  const y = 1 + ‸'],
    expect: { lacks: ['y'] },
  },
  {
    place: 'grammar',
    title: 'SC-05 After a nested block ends',
    src: ['  if n:\n    let inner = 1\n  ‸', '  { const inner = 1 }\n  ‸'],
    expect: { lacks: ['inner'] },
  },
  {
    place: 'grammar',
    title: 'SC-06 Loop variable',
    src: ['  for i in xs:\n    ‸\n    1', '  for k, v in m:\n    ‸\n    1'],
    expect: { anyOf: ['i', 'k'] },
  },
  {
    place: 'grammar',
    title: 'SC-06b Loop variable after the loop',
    src: ['  for i in xs:\n    1\n  ‸'],
    expect: { lacks: ['i'] },
  },
  {
    place: 'grammar',
    title: 'SC-07 Loop variable in its own iterable',
    src: ['  for i in ‸'],
    expect: { lacks: ['i'] },
  },
  {
    place: 'grammar',
    title: 'SC-08 Lambda parameters',
    src: ['  const f = fn(q): ‸', '  const f = fn q: ‸', '  const f = fn(q: Int): { ‸ }'],
    expect: { has: ['q'] },
  },
  {
    place: 'grammar',
    title: 'SC-08b Lambda parameter outside',
    src: ['  const f = fn(q): q\n  ‸'],
    expect: { lacks: ['q'] },
  },
  {
    place: 'grammar',
    title: 'SC-09 Match arm bindings',
    src: [
      '  match d:\n    case Approved(by): ‸',
      '  match d:\n    case Rejected(_, why): ‸',
      '  match o:\n    case Int as count: ‸',
    ],
    expect: { anyOf: ['by', 'why', 'count'] },
  },
  {
    place: 'grammar',
    title: 'SC-09b Arm bindings stay in their arm',
    src: ['  match d:\n    case Approved(by): 1\n    case Expired: ‸'],
    expect: { lacks: ['by'] },
  },
  {
    place: 'grammar',
    title: "SC-10 Guard sees the arm's bindings",
    src: ['  match d:\n    case Rejected(_, why) if ‸'],
    expect: { has: ['why'], lacks: ['reason'] },
  },
  {
    place: 'grammar',
    title: 'SC-11 is binds on the right of and and in the body',
    src: ['  if r is Ok(y) and ‸', '  if r is Ok(y):\n    ‸\n    1'],
    expect: { has: ['y'] },
  },
  {
    place: 'grammar',
    title: 'SC-11b is bindings are not there after or, or in else',
    src: ['  if r is Ok(y) or ‸', '  if r is Ok(y):\n    1\n  else:\n    ‸'],
    expect: { lacks: ['y'] },
  },
  {
    place: 'grammar',
    title: 'SC-12 Top-level names in any order',
    src: ['  ‸'],
    expect: {
      has: [
        'plus',
        'paint',
        'fetch',
        'work',
        'Pair',
        'Lease',
        'Cfg',
        'Box',
        'Color',
        'Decision',
        'Id',
        't',
      ],
    },
  },
  {
    place: 'grammar',
    title: 'SC-12b Declared below',
    src: ['  ‸\nfn later() -> Int: 1\nstruct Late { a: Int }'],
    expect: { has: ['later', 'Late'] },
  },
  {
    place: 'grammar',
    title: 'SC-13 Local functions are not hoisted',
    src: ['  ‸\n  fn inner() -> Int: 1'],
    expect: { lacks: ['inner'] },
  },
  {
    place: 'grammar',
    title: 'SC-13b Local functions below their declaration',
    src: ['  fn inner() -> Int: 1\n  ‸'],
    expect: { has: ['inner'] },
  },
  {
    place: 'grammar',
    title: 'SC-14 Own private names',
    src: ['  ‸'],
    expect: { has: ['_hidden'] },
  },
  {
    place: 'member',
    title: "SC-14b Other modules' private names",
    src: ['  time.‸'],
    trigger: '.',
    expect: { lacksPrefix: '_' },
  },
  {
    place: 'grammar',
    title: 'SC-15 Prelude and namespaces',
    src: ['  ‸'],
    expect: {
      has: ['panic', 'Array', 'Optional', 'Result', 'time'],
      lacks: ['Ok', 'Err'],
    },
  },
  {
    place: 'grammar',
    title: 'SC-16 One entry per name',
    src: ['  const xs = [1]\n  ‸'],
    expect: { unique: true },
  },
  {
    place: 'grammar',
    title: 'SC-17 self',
    src: ['fn Pair.double(self: Pair) -> Int:\n  ‸'],
    tail: '\n  0\n',
    expect: { has: ['self'] },
  },
  {
    place: 'grammar',
    title: 'SC-18 Type parameters as values',
    src: ['fn g<T>(x: T) -> Int:\n  ‸'],
    tail: '\n  0\n',
    expect: { has: ['T'] },
  },
  {
    place: 'grammar',
    title: "SC-19 Other functions' locals and parameters",
    src: ['fn other(zzz: Int) -> Int:\n  let qqq = 1\n  qqq\nfn g() -> Int:\n  ‸'],
    tail: '\n  0\n',
    expect: { lacks: ['zzz', 'qqq'] },
  },
  {
    place: 'grammar',
    title: 'SC-20 Comprehension variable',
    src: ['  const e = [for x in xs: ‸', '  const e = [for x in xs if ‸'],
    expect: { has: ['x'] },
  },
  {
    place: 'grammar',
    title: 'SC-21 named holder',
    src: ['  const pending = holder()\n  ‸'],
    expect: { has: ['pending'] },
  },
  {
    place: 'grammar',
    title: 'SC-22 Imports in scope',
    src: [
      "from '/std/time' import delay\nfn g():\n  ‸",
      "from '/std/time' import * as tm\nfn g():\n  ‸",
    ],
    expect: { anyOf: ['delay', 'tm'] },
  },
];

describeScenarios('completion scenarios SC', scenarios);
