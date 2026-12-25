/**
 * Completion scenarios ME of docs/work/done/completion/ (members), one test each.
 * A test named `<ID> <title>` pinned with `fails` is a scenario the server does not meet yet
 * (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: 'member',
    title: 'ME-01 Value members',
    src: ['  p.‸'],
    trigger: '.',
    expect: {
      has: ['first', 'second', 'sum'],
      lacks: ['make', 'let', 'xs'],
      insert: [
        ['first', 'first'],
        ['sum', 'sum($0)'],
      ],
    },
  },
  {
    place: 'member',
    title: 'ME-02 Type statics',
    src: ['  Pair.‸'],
    trigger: '.',
    expect: { has: ['make'], lacks: ['first', 'sum', 'let'] },
  },
  {
    place: 'member',
    title: 'ME-03 Enum variants',
    src: ['  Decision.‸'],
    trigger: '.',
    expect: {
      has: ['Approved', 'Rejected', 'Expired'],
      lacks: ['let', 'xs'],
      insert: [
        ['Approved', 'Approved($0)'],
        ['Expired', 'Expired'],
      ],
    },
  },
  {
    place: 'member',
    title: 'ME-04 Namespaces',
    src: ['  time.‸'],
    trigger: '.',
    expect: { has: ['delay', 'now', 'Duration'], lacks: ['let', 'xs', '_hidden'] },
  },
  {
    place: 'member',
    title: 'ME-05 Optional chain on a non-optional, warned of but still reading its members',
    src: ['  p?.‸'],
    trigger: '.',
    expect: { has: ['first', 'second', 'sum'] },
  },
  {
    place: 'member',
    title: 'ME-05b Optional chain',
    src: ['  po?.‸'],
    trigger: '.',
    expect: { has: ['first', 'second', 'sum'] },
  },
  {
    place: 'member',
    title: 'ME-06 Shared structs: fields by ->, methods by .',
    src: ['  l->‸'],
    trigger: '>',
    expect: { has: ['name', 'renewals'] },
  },
  {
    place: 'member',
    title: 'ME-06b Shared struct by dot',
    src: ['  l.‸'],
    trigger: '.',
    expect: { lacks: ['name', 'renewals'] },
  },
  {
    place: 'member',
    title: 'ME-07 Chains',
    src: [
      '  cfg.note?.‸',
      '  xs.slice(0, 1).‸',
      '  xs.at(0)?.‸',
      '  Pair.make().‸',
      '  paint(Color.Red, 1).‸',
      '  (p).‸',
      '  [1, 2].‸',
      '  "text".‸',
    ],
    trigger: '.',
    expect: { lacks: ['let', 'xs'], nonEmpty: true },
  },
  {
    place: 'member',
    title: 'ME-07b Chain members, concrete',
    src: ['  Pair.make().‸', '  xs.slice(0, 1).‸'],
    trigger: '.',
    expect: { anyOf: ['first', 'length'] },
  },
  {
    place: 'member',
    title: 'ME-08 Collections',
    src: ['  xs.‸', '  m.‸'],
    trigger: '.',
    expect: { anyOf: ['push', 'get'] },
  },
  {
    place: 'member',
    title: 'ME-09 Typing on',
    src: ['  p.fi‸', '  p.‸first', '  p.fi‸rst'],
    expect: { has: ['first', 'second'], lacks: ['let', 'xs'] },
  },
  {
    place: 'member',
    title: 'ME-10 A member spelled like a keyword',
    src: ['  xs.in‸', '  p.is‸', '  m.for‸'],
    expect: { lacks: ['let', 'xs'] },
  },
  {
    place: 'member',
    title: 'ME-12 Unresolved receiver',
    src: ['  nope.‸', '  p.nothing.‸', '  nope()?.‸'],
    trigger: '.',
    expect: { none: true },
  },
  {
    place: 'member',
    title: 'ME-13 Tuples',
    src: ['  const tp = (1, "a")\n  tp.‸'],
    trigger: '.',
    expect: { has: ['0', '1'] },
  },
  {
    place: 'member',
    title: 'ME-14 Integer literal before a dot',
    src: ['  1.‸'],
    trigger: '.',
    expect: { none: true },
  },
  {
    place: 'member',
    title: 'ME-14b Float literal before a dot',
    src: ['  3.14.‸'],
    trigger: '.',
    expect: { lacks: ['let', 'xs'], nonEmpty: true },
  },
  {
    place: 'member',
    title: 'ME-15 Statics through a type parameter',
    src: ['fn g<T: Zero>(x: T) -> Int:\n  T.‸'],
    trigger: '.',
    tail: '\n  0\n',
    expect: { has: ['zero'], lacks: ['let'] },
  },
  {
    place: 'member',
    title: 'ME-16 Generic statics',
    src: ['  Slot.‸'],
    trigger: '.',
    expect: { has: ['create'], lacks: ['let', 'xs'] },
  },
  {
    place: 'grammar',
    title: 'ME-18 Comparison >',
    src: ['  let b = n >‸', '  let b = n >=‸'],
    trigger: '>',
    expect: { none: true },
  },
  {
    place: 'grammar',
    title: 'ME-19 Dot after ..',
    src: ['  let r = 0..‸', '  let s = [...‸'],
    trigger: '.',
    expect: { none: true },
  },
];

describeScenarios('completion scenarios ME', scenarios);
