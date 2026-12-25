/**
 * Completion scenarios AN, ST of docs/work/done/completion/ (annotations; statements), one test each.
 * A test named `<ID> <title>` pinned with `fails` is a scenario the server does not meet yet
 * (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: 'annotation',
    title: 'AN-01 Annotation name before a declaration',
    src: ['@‸\nstruct S:\n  a: Int', '@‸\nfn g(): 1'],
    trigger: '@',
    expect: {
      has: ['Pair', 'Waypoint'],
      lacks: ['plus', 'Color', 'let'],
      insert: [
        ['Pair', 'Pair{$0}'],
        ['Waypoint', 'Waypoint{$0}'],
      ],
    },
  },
  {
    place: 'annotation',
    title: 'AN-02 Annotation before a field',
    src: ['struct S:\n  @‸\n  a: Int', 'struct S:\n  @‸ a: Int'],
    trigger: '@',
    expect: { has: ['Pair', 'Waypoint'], lacks: ['plus', 'let'] },
  },
  {
    place: 'annotation',
    title: 'AN-03 Annotation on a statement',
    src: ['  @‸\n  await fetch("a")'],
    trigger: '@',
    where: 'async',
    expect: { has: ['Waypoint'], lacks: ['Pair', 'plus', 'let'] },
  },
  {
    place: 'literalField',
    title: 'AN-04 Annotation fields',
    src: ['struct D:\n  reason: String\n  code: Int\n@D{‸'],
    trigger: '{',
    expect: { has: ['reason', 'code'], lacks: ['plus', 'xs', 'let'] },
  },
  {
    place: 'literalField',
    title: "AN-04b The prelude annotation's field",
    src: ['@Waypoint{‸'],
    trigger: '{',
    expect: { has: ['label'], lacks: ['plus', 'xs', 'let'] },
  },
  {
    place: 'annotation',
    title: 'AN-05 No annotation in expressions',
    src: ['  let x = @‸'],
    trigger: '@',
    expect: { none: true },
  },
  {
    place: 'grammar',
    title: 'ST-01 Blank line in a function body',
    src: ['  ‸', '  let y = 1\n  ‸'],
    expect: {
      has: [
        'xs',
        'p',
        'plus',
        'Pair',
        'time',
        'let',
        'const',
        'if',
        'for',
        'while',
        'match',
        'return',
        'true',
        'none',
      ],
      lacks: [
        'enum',
        'trait',
        'import',
        'extern',
        'case',
        'in',
        'is',
        'and',
        'or',
        'as',
        'elif',
        'else',
        'Red',
        'Approved',
        'break',
        'continue',
        'await',
      ],
    },
  },
  {
    place: 'grammar',
    title: 'ST-02 elif and else after an if block',
    src: ['  if n:\n    1\n  ‸', '  if n:\n    1\n  elif o:\n    2\n  ‸', '  if n:\n    1\n  ‸x'],
    expect: { has: ['else', 'elif'] },
  },
  {
    place: 'grammar',
    title: 'ST-03 else is offered nowhere else',
    src: ['  while n:\n    1\n  ‸', '  if n:\n    1\n  else:\n    2\n  ‸'],
    expect: { lacks: ['else', 'elif'] },
  },
  {
    place: 'grammar',
    title: 'ST-04 Inside a match body',
    src: ['  match d:\n    ‸'],
    expect: { has: ['case'], lacks: ['xs', 'let', 'plus', 'if'] },
  },
  {
    place: 'grammar',
    title: 'ST-05 Inside a select body',
    src: ['  select:\n    ‸', '  select:\n    case work(1) as v: v\n    ‸'],
    where: 'async',
    expect: { has: ['case', 'else'], lacks: ['xs', 'let', 'plus'] },
  },
  {
    place: 'grammar',
    title: 'ST-06 Loop-only and async-only keywords',
    src: ['  while n:\n    ‸', '  for i in xs:\n    ‸'],
    expect: { has: ['break', 'continue'] },
  },
  {
    place: 'grammar',
    title: 'ST-06b await only where it may stand',
    src: ['  ‸'],
    where: 'async',
    expect: { has: ['await'] },
  },
  {
    place: 'declaredName',
    title: 'ST-07 Declaring names after let, const and for',
    src: ['  let ‸', '  const ‸', '  let a, ‸', '  for ‸', '  for i, ‸'],
    expect: { lacks: ['xs', 'plus', 'Pair', 'if', 'true', 'let', 'while'] },
  },
  {
    place: 'grammar',
    title: 'ST-08 After for x',
    src: ['  for x ‸'],
    expect: { has: ['in'], lacks: ['xs', 'let', 'plus'] },
  },
  {
    place: 'grammar',
    title: 'ST-09 After the iterable and a range',
    src: ['  for i in 0..10 ‸', '  for i in n + 1 ‸'],
    expect: { lacks: ['xs', 'let', 'plus'] },
  },
  {
    place: 'grammar',
    title: 'ST-10 Value of for, while, if, match, return, drop',
    src: ['  for i in ‸', '  while ‸', '  if ‸', '  elif ‸', '  match ‸', '  drop ‸', '  return ‸'],
    expect: {
      has: ['xs', 'p', 'plus', 'true'],
      lacks: [
        'let',
        'const',
        'while',
        'for',
        'enum',
        'trait',
        'import',
        'extern',
        'case',
        'else',
        'in',
        'is',
        'and',
        'or',
      ],
    },
  },
  {
    place: 'grammar',
    title: 'ST-11 break and continue labels',
    src: [
      '  outer: for i in xs:\n    for j in xs:\n      break ‸',
      '  outer: for i in xs:\n    continue ‸',
    ],
    expect: { exact: ['outer'] },
  },
  {
    place: 'grammar',
    title: "ST-13 spawn, a short form's head",
    src: ['  spawn ‸'],
    expect: { has: ['work', 'fetch', 'is'], lacks: ['let', 'if'] },
  },
  {
    place: 'grammar',
    title: 'ST-15 After ; and inside { } blocks',
    src: ['  const a = 1; ‸', '  const a = { const b = 1; ‸ }', '  if n: { ‸ }'],
    expect: {
      has: ['let', 'xs', 'return'],
      lacks: ['enum', 'trait', 'import', 'extern', 'case', 'in'],
    },
  },
  {
    place: 'grammar',
    title: 'ST-16 One-line body',
    src: ['  if n: ‸', '  while n: ‸', '  for i in xs: ‸'],
    expect: {
      has: ['xs', 'return'],
      lacks: ['enum', 'trait', 'import', 'extern', 'case'],
    },
  },
  {
    place: 'grammar',
    title: 'ST-17 Assignment target',
    src: ['  p.first = ‸', '  xs[0] = ‸', '  n += ‸'],
    expect: { has: ['xs', 'plus'], lacks: ['let', 'while', 'case'] },
  },
];

describeScenarios('completion scenarios AN, ST', scenarios);
