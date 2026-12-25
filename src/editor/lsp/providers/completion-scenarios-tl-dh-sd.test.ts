/**
 * Completion scenarios TL, DH, SD of docs/work/done/completion/ (top level; declaration headers; struct,
 * enum, trait and alias bodies), one test each. A test named `<ID> <title>` pinned with `fails` is
 * a scenario the server does not meet yet (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: 'grammar',
    title: 'TL-01 Blank line between declarations',
    src: ['‸'],
    expect: {
      has: ['fn', 'async', 'struct', 'enum', 'trait', 'from', 'extern', 'type', 'shared', 'const'],
      lacks: [
        'let',
        'if',
        'for',
        'while',
        'match',
        'select',
        'return',
        'drop',
        'true',
        'none',
        'not',
        'case',
        'elif',
        'else',
        'in',
        'is',
        'and',
        'or',
        'as',
        'Pair',
        'plus',
        'Red',
        'time',
      ],
    },
  },
  {
    place: 'grammar',
    title: 'TL-02 Partly typed declaration keyword',
    src: ['fn‸', 'st‸'],
    expect: { has: ['fn', 'struct'], lacks: ['let', 'while', 'plus', 'Pair'] },
  },
  {
    place: 'grammar',
    title: 'TL-03 After async',
    src: ['async ‸'],
    expect: { exact: ['fn'] },
  },
  {
    place: 'grammar',
    title: 'TL-04 After shared',
    src: ['shared ‸'],
    expect: { exact: ['struct'] },
  },
  {
    place: 'declaredName',
    title: 'TL-05 After extern',
    src: ['extern ‸'],
    expect: {
      has: ['fn', 'struct', 'shared', 'sendable', 'live', 'ista'],
      lacks: ['plus', 'Pair', 'let', 'if'],
    },
  },
  {
    place: 'declaredName',
    title: 'TL-06 Top-level const name',
    src: ['const ‸'],
    expect: { none: true },
  },
  {
    place: 'member',
    title: 'TL-07 Dot after a name at top level',
    src: ['Pair.‸', 'p.‸'],
    trigger: '.',
    expect: { none: true },
  },
  {
    place: 'grammar',
    title: 'TL-08 Top-level const value',
    src: ['const limit = ‸'],
    expect: {
      has: ['true', 'none', 'plus', 'Pair'],
      lacks: ['let', 'const', 'for', 'while', 'select', 'return', 'drop', 'case', 'else', 'await'],
    },
  },
  {
    place: 'declaredName',
    title: 'DH-01 Function name',
    src: ['fn ‸', 'async fn ‸'],
    expect: { has: ['Pair', 'Color'], lacks: ['plus', 'let', 'if', 'xs', 'Red'] },
  },
  {
    place: 'member',
    title: 'DH-02 Static function name after the type',
    src: ['fn Pair.‸'],
    trigger: '.',
    expect: { none: true },
  },
  {
    place: 'declaredName',
    title: 'DH-03 Generic parameter name',
    src: ['fn g<‸', 'struct Box2<‸', 'enum E<A, ‸'],
    expect: { none: true },
  },
  {
    place: 'type',
    title: 'DH-04 Generic bound',
    src: ['fn g<T: ‸', 'fn g<T: Shape & ‸'],
    expect: { has: ['Shape', 'Pair', 'Int'], lacks: ['plus', 'let'] },
  },
  {
    place: 'declaredName',
    title: 'DH-05 Parameter name',
    src: ['fn g(‸', 'fn g(a: Int, ‸', 'ista async fn g(‸'],
    expect: { lacks: ['plus', 'Pair', 'Int', 'let', 'xs'] },
  },
  {
    place: 'grammar',
    title: 'DH-06 Parameter default',
    src: ['fn g(a: Int, b = ‸', 'fn g(a: Int, b: Int = ‸'],
    expect: { has: ['a', 'plus', 'Pair', 'true'], lacks: ['b', 'let', 'while'] },
  },
  {
    place: 'declaredName',
    title: 'DH-07 Parameter after ...',
    src: ['fn g(...‸'],
    expect: { none: true },
  },
  {
    place: 'declaredName',
    title: 'SD-01 Field name in a struct body',
    src: ['struct S:\n  ‸', 'struct S:\n  a: Int\n  ‸', 'struct S { a: Int, ‸'],
    expect: { has: ['type'], lacks: ['Int', 'S', 'fn'] },
  },
  {
    place: 'grammar',
    title: 'SD-02 Field default',
    src: [
      'struct R:\n  times: Int = 3\n  backoff = ‸\n  later: Int = 1',
      'struct R { times: Int = 3, backoff: Int = ‸',
    ],
    expect: { has: ['times', 'plus', 'true'], lacks: ['later', 'backoff', 'let'] },
  },
  {
    place: 'declaredName',
    title: 'SD-03 Variant name',
    src: ['enum E:\n  ‸', 'enum E { A, ‸', 'enum E:\n  A\n  ‸'],
    expect: { has: ['type'], lacks: ['Int', 'E', 'fn'] },
  },
  {
    place: 'type',
    title: 'SD-03b Variant payload field',
    src: ['enum E:\n  A(x: ‸', 'enum E { A(x: Int, y: ‸'],
    expect: { has: ['Int', 'Pair'], lacks: ['plus', 'Red', 'let'] },
  },
  {
    place: 'declaredName',
    title: "SD-03c Variant field name: a variant's parameters declare no associated type",
    src: [
      'enum E { A(‸) }',
      'enum E { A(x: Int, ‸) }',
      'enum E { A(...‸) }',
      'enum E:\n  A(\n    ‸\n  )',
    ],
    expect: { none: true },
  },
  {
    place: 'declaredName',
    title: 'SD-04 Declaring a name after struct, enum, trait, type',
    src: ['struct ‸', 'enum ‸', 'trait ‸', 'type ‸', 'shared struct ‸', 'shape ‸'],
    expect: { none: true },
  },
  {
    place: 'declaredName',
    title: 'SD-05 Trait method header',
    src: ['trait Z:\n  fn ‸'],
    expect: { has: ['Self'], lacks: ['plus', 'xs', 'let'] },
  },
  {
    place: 'member',
    title: 'SD-05b After Self in a trait method header',
    src: ['trait Z:\n  fn Self.‸'],
    expect: { none: true },
  },
  {
    place: 'type',
    title: 'SD-06 Type default of a type parameter',
    src: ['enum E<T, R = ‸', 'struct B<T = ‸'],
    expect: { has: ['Int', 'Pair'], lacks: ['plus', 'let'] },
  },
];

describeScenarios('completion scenarios TL, DH, SD', scenarios);
