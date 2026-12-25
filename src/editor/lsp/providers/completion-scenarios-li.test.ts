/**
 * Completion scenarios LI of docs/work/done/completion/ (struct and variant literals), one test each.
 * A test named `<ID> <title>` pinned with `fails` is a scenario the server does not meet yet
 * (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: 'literalField',
    title: 'LI-01 Field names after {',
    src: ['  Pair{‸}', '  Pair{‸', '  Pair{ ‸'],
    trigger: '{',
    expect: {
      has: ['first', 'second'],
      insert: [['first', 'first: ']],
      retrigger: ['first', 'second'],
    },
  },
  {
    place: 'literalField',
    title: 'LI-01b Field names after {, invoked',
    src: ['  Pair{‸}', '  Pair{fi‸}', '  Pair{ ‸ }'],
    expect: {
      has: ['first', 'second'],
      insert: [['first', 'first: ']],
      lacks: ['xs', 'plus', 'let'],
    },
  },
  {
    place: 'literalField',
    title: 'LI-02 Fields after a comma',
    src: ['  Pair{first: 1, ‸}', '  Pair{first: 1,‸}'],
    trigger: ',',
    expect: { exact: ['second'], insert: [['second', 'second: ']], retrigger: ['second'] },
  },
  {
    place: 'literalField',
    title: 'LI-03 Fields after ,  (space typed)',
    src: ['  Pair{first: 1, ‸}'],
    trigger: ' ',
    expect: { exact: ['second'] },
  },
  {
    place: 'literalField',
    title: 'LI-04 Fields after {  (space typed)',
    src: ['  Pair{ ‸}'],
    trigger: ' ',
    expect: { has: ['first', 'second'], lacks: ['xs', 'plus', 'let'] },
  },
  {
    place: 'literalField',
    title: 'LI-05 Typing on after a comma',
    src: ['  Pair{first: 1, s‸}', '  Pair{first: 1, ‸s}'],
    expect: { exact: ['second'] },
  },
  {
    place: 'literalField',
    title: 'LI-06 Fields on a continuation line',
    src: [
      '  Pair{\n    first: 1,\n    ‸\n  }',
      '  Pair{\n    ‸\n  }',
      '  Pair{\n    first: 1,\n    ‸\n    }',
    ],
    expect: { has: ['second'], lacks: ['xs', 'plus', 'let'] },
  },
  {
    place: 'grammar',
    title: 'LI-07 Value after field: ',
    src: ['  Pair{first: ‸}', '  Pair{second: 1, first: ‸}'],
    trigger: ' ',
    expect: { has: ['xs', 'plus', 'true'], lacks: ['let', 'second', 'first'] },
  },
  {
    place: 'literalField',
    title: 'LI-08 Every field given',
    src: ['  Pair{first: 1, second: 2, ‸}', '  Pair{first: 1, second: 2,‸}'],
    trigger: ',',
    expect: { none: true },
  },
  {
    place: 'literalField',
    title: 'LI-09 Single-field struct: field or positional value',
    src: ['  UserId{‸}'],
    trigger: '{',
    expect: { has: ['id'], lacks: ['xs', 'plus', 'u'] },
  },
  {
    place: 'literalField',
    title: 'LI-10 Shorthand',
    src: ['  const first = 1\n  Pair{‸}', '  const first = 1\n  Pair{fi‸}'],
    expect: { insertTexts: [['first', ['first', 'first: ']]] },
  },
  {
    place: 'grammar',
    title: 'LI-11 Spread value',
    src: ['  Pair{...‸}'],
    expect: { has: ['p'], within: { labels: ['p'], k: 3 } },
  },
  {
    place: 'literalField',
    title: 'LI-11b Fields after a spread',
    src: ['  Pair{...p, ‸}'],
    trigger: ',',
    expect: { has: ['first', 'second'], lacks: ['xs', 'plus'] },
  },
  {
    place: 'literalField',
    title: 'LI-12 Spread as an item',
    src: ['  Pair{‸}'],
    trigger: '{',
    expect: { has: ['...'] },
  },
  {
    place: 'literalField',
    title: "LI-13 Braces after a variant's name",
    src: [
      '  Decision.Rejected{‸}',
      '  const e: Decision = Rejected{by: "x", ‸}',
      '  const e: Result<Int> = Ok{‸}',
      '  const e = Result.Ok{va‸}',
    ],
    trigger: '{',
    expect: { lacks: ['by', 'reason', 'value', '...'] },
  },
  {
    place: 'literalField',
    title: 'LI-15 Shared struct',
    src: ['  new Lease{‸}', '  new Lease{name: "a", ‸}'],
    trigger: '{',
    expect: { has: ['renewals'], lacks: ['xs', 'plus', 'let'] },
  },
  {
    place: 'literalField',
    title: 'LI-16 Defaults rank after required fields',
    src: ['  Opts{‸}'],
    expect: { before: [['zeta', 'alpha']] },
  },
  {
    place: 'literalField',
    title: 'LI-17 Nested literals',
    src: ['  Cfg{color: Color.Red, n: Pair{‸}}', '  Cfg{color: Color.Red, n: Pair{first: 1, ‸}}'],
    expect: { lacks: ['color', 'note'], has: ['second'] },
  },
  {
    place: 'literalField',
    title: 'LI-18 Literal as an argument or element',
    src: ['  paint(Color.Red, Pair{‸}.first)', '  const a = [Pair{first: 1, ‸}]'],
    expect: { has: ['second'] },
  },
  {
    place: 'literalField',
    title: 'LI-19 Generic struct',
    src: ['  Box<Int>{‸}'],
    trigger: '{',
    expect: { has: ['value', 'tag'], detail: [['value', 'Int']] },
  },
  {
    place: 'literalField',
    title: 'LI-19b Generic struct by expected type',
    src: ['  const b: Box<String> = Box{‸}'],
    trigger: '{',
    expect: { has: ['value', 'tag'], detail: [['value', 'String']] },
  },
  {
    place: 'literalField',
    title: 'LI-20 Anonymous struct literal',
    src: ['  struct{‸}', '  const b: { sku: String, qty: Int } = struct{‸}', '  struct{...p, ‸}'],
    trigger: '{',
    expect: { lacks: ['xs', 'plus', 'let'] },
  },
  {
    place: 'literalField',
    title: 'LI-21 Struct without fields',
    src: ['struct Marker\nfn g() -> Int:\n  Marker{‸}\n  0'],
    trigger: '{',
    expect: { none: true },
  },
  {
    place: 'literalField',
    title: 'LI-22 Mid-word',
    src: ['  Pair{fi‸rst: 1}', '  Pair{first: 1, se‸cond: 2}'],
    expect: { has: ['second'], lacks: ['xs', 'plus'] },
  },
  {
    place: ['grammar', 'declaredName'],
    title: 'LI-23 Not a literal: block, declaration braces',
    src: ['  const x = { ‸ }', 'struct S { ‸ }'],
    trigger: '{',
    expect: { none: true },
  },
  {
    place: 'literalField',
    title: 'LI-24 Unknown type',
    src: ['  Nope{‸}', '  Nope{a: 1, ‸}'],
    trigger: '{',
    expect: { none: true },
  },
];

describeScenarios('completion scenarios LI', scenarios);
