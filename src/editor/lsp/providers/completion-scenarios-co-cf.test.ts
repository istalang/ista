/**
 * Completion scenarios CO, CF of docs/work/done/completion/ (collections, lambdas, templates; control
 * flow), one test each. A test named `<ID> <title>` pinned with `fails` is a scenario the server
 * does not meet yet (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: 'grammar',
    title: 'CO-01 Array and map literals',
    src: [
      '  const a = [‸',
      '  const a = [1, ‸',
      '  const a = [...‸',
      '  const a = ["k": ‸',
      '  const a = [1, 2][‸',
    ],
    expect: { has: ['xs', 'plus', 'true'], lacks: ['let', 'while', 'case'] },
  },
  {
    place: 'grammar',
    title: 'CO-02 Spread',
    src: ['  const a = [...‸'],
    expect: { within: { labels: ['xs'], k: 3 } },
    fails: true,
  },
  {
    place: 'grammar',
    title: 'CO-03 Tuples and ranges and slices',
    src: ['  const t = (1, ‸', '  const r = 0..‸', '  const s = xs[1..‸'],
    expect: { has: ['xs', 'plus'], lacks: ['let', 'case'] },
  },
  {
    place: 'grammar',
    title: 'CO-04 Comprehension',
    src: ['  const e = [for x in xs if ‸', '  const e = [for x in xs: ‸'],
    expect: { has: ['x', 'xs'], lacks: ['let'] },
  },
  {
    place: 'declaredName',
    title: 'CO-04b Comprehension binder',
    src: ['  const e = [for ‸'],
    expect: { none: true },
  },
  {
    place: 'declaredName',
    title: 'CO-05 Lambda parameters',
    src: ['  const f = fn ‸'],
    expect: { none: true },
  },
  {
    place: 'declaredName',
    title: 'CO-05b Lambda parameters in parentheses',
    src: ['  const f = fn(‸', '  const f = fn(a, ‸', '  const f = fn(mut ‸'],
    expect: { has: ['esc'] },
  },
  {
    place: 'grammar',
    title: 'CO-06 Lambda body',
    src: ['  const f = fn(q): ‸', '  const f = fn q: ‸'],
    expect: { has: ['q', 'xs'], lacks: ['let'] },
  },
  {
    place: 'type',
    title: 'CO-06b Lambda annotation',
    src: ['  const f = fn(q: ‸'],
    expect: { has: ['Int', 'Pair'], lacks: ['xs', 'plus', 'let'] },
  },
  {
    place: 'grammar',
    title: 'CO-07 Template interpolation',
    src: ['  const s = `id ${‸}`', '  const s = `id ${n} and ${‸'],
    expect: { has: ['xs', 'n', 'plus'], lacks: ['let', 'case'] },
  },
  {
    place: 'nothing',
    title: 'CO-08 Template text',
    src: ['  const s = `id ‸`', '  const s = `${n} ‸ tail`'],
    expect: { none: true },
  },
  {
    place: 'grammar',
    title: 'CO-09 Index',
    src: ['  xs[‸]', '  m[‸]'],
    expect: { has: ['n'], lacks: ['let'] },
  },
  {
    place: 'grammar',
    title: 'CF-01 Condition',
    src: ['  if ‸', '  while ‸', '  if n > 1 and ‸'],
    expect: { has: ['xs', 'n', 'true'], lacks: ['let', 'for'] },
  },
  {
    place: 'grammar',
    title: 'CF-02 Scrutinee',
    src: ['  match ‸'],
    expect: { has: ['d', 'xs'], lacks: ['let', 'for'] },
  },
  {
    place: 'grammar',
    title: 'CF-03 Select case',
    src: ['  await select:\n    case ‸', '  select:\n    case work(1) as v: v\n    case ‸'],
    where: 'async',
    expect: { has: ['fetch', 'work'], lacks: ['let', 'for'] },
  },
  {
    place: 'grammar',
    title: 'CF-04 After the awaited future',
    src: ['  select:\n    case work(1) ‸'],
    where: 'async',
    expect: { has: ['as', 'plus'], lacks: ['let', 'true'] },
  },
  {
    place: 'declaredName',
    title: 'CF-05 Binding after as',
    src: ['  select:\n    case work(1) as ‸', '  match d:\n    case Approved(by) as ‸'],
    where: 'async',
    expect: { none: true },
  },
  {
    place: 'grammar',
    title: 'CF-06 Result of await select',
    src: ['  const v = await select:\n    case work(1): 1\n    else: ‸'],
    where: 'async',
    expect: { has: ['xs'] },
  },
  {
    place: 'grammar',
    title: 'CF-07 Line-start case in a nested match',
    src: ['  match d:\n    case Approved(by):\n      match o:\n        ‸'],
    expect: { has: ['case'], lacks: ['xs', 'let'] },
  },
];

describeScenarios('completion scenarios CO, CF', scenarios);
