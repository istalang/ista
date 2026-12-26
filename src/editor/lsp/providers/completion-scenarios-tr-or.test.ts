/**
 * Completion scenarios TR, OR of docs/work/done/completion/ (opening and staying open; item shape,
 * order, kinds), one test each. A test named `<ID> <title>` pinned with `fails` is a scenario the
 * server does not meet yet (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: 'member',
    title: 'TR-01 Members open on .',
    src: ['  p.‸'],
    trigger: '.',
    expect: { has: ['first'] },
  },
  {
    place: 'member',
    title: 'TR-02 Members open on the > of ->',
    src: ['  l->‸'],
    trigger: '>',
    expect: { has: ['name'] },
  },
  {
    place: 'literalField',
    title: 'TR-03 Fields open on { in a literal',
    src: ['  Pair{‸}'],
    trigger: '{',
    expect: { has: ['first'] },
  },
  {
    place: 'literalField',
    title: 'TR-04 Fields open on , in a literal',
    src: ['  Pair{first: 1,‸}'],
    trigger: ',',
    expect: { has: ['second'] },
  },
  {
    place: 'literalField',
    title: 'TR-05 …and stay open when the space is typed',
    src: ['  Pair{first: 1, ‸}'],
    trigger: ' ',
    expect: { has: ['second'] },
  },
  {
    place: 'grammar',
    title: 'TR-06 Declared trigger characters',
    src: ['  ‸'],
    expect: { triggers: ['.', '>', '{', ',', ' ', '@', "'", '"', '/'] },
  },
  {
    place: 'literalField',
    title: 'TR-07 Invoked and trigger lists agree',
    src: [{ src: '  Pair{‸}' }, { src: '  Pair{‸}', trigger: '{' }],
    same: true,
    expect: {},
  },
  {
    place: 'literalField',
    title: 'TR-07b Invoked and trigger lists agree after a comma',
    src: [{ src: '  Pair{first: 1, ‸}' }, { src: '  Pair{first: 1,‸}', trigger: ',' }],
    same: true,
    expect: {},
  },
  {
    place: 'member',
    title: 'TR-08 The list does not depend on the typed prefix',
    src: ['  p.‸', '  p.f‸', '  p.first‸'],
    same: true,
    expect: {},
  },
  {
    place: 'literalField',
    title: 'TR-08b Prefix independence in a literal',
    src: ['  Pair{first: 1, ‸}', '  Pair{first: 1, s‸}', '  Pair{first: 1, zzz‸}'],
    same: true,
    expect: {},
  },
  {
    place: 'literalField',
    title: 'TR-09 Accepting a field re-opens a list',
    src: ['  Pair{‸}'],
    trigger: '{',
    expect: { retrigger: ['first', 'second'], has: ['first'] },
  },
  {
    place: 'callArgument',
    title: 'TR-10 Accepting a named argument re-opens a list',
    src: ['  plus(‸'],
    expect: { retrigger: ['a:'], has: ['a:'] },
  },
  {
    place: 'member',
    title: 'TR-11 Accepting a method opens signature help',
    src: ['  p.‸'],
    trigger: '.',
    expect: { has: ['sum'], command: [['sum', 'editor.action.triggerParameterHints']] },
  },
  {
    place: 'grammar',
    title: 'TR-12 Commit characters',
    src: ['  Pair‸'],
    expect: { commit: [['time', '.']] },
  },
  {
    place: 'grammar',
    title: 'OR-01 Names rank by nearness',
    src: ['  const loc = 1\n  ‸'],
    expect: {
      before: [
        ['loc', 'plus'],
        ['xs', 'plus'],
        ['plus', 'Array'],
        ['Pair', 'Result'],
        ['plus', 'fn'],
        ['Array', 'while'],
      ],
    },
  },
  {
    place: 'member',
    title: 'OR-02 Members rank fields first, then methods',
    src: ['  p.‸'],
    trigger: '.',
    expect: { before: [['second', 'sum']] },
  },
  {
    place: 'grammar',
    title: 'OR-03 Kinds',
    src: ['  ‸'],
    expect: {
      kind: [
        ['Pair', 'Struct'],
        ['Color', 'Enum'],
        ['plus', 'Function'],
        ['xs', 'Variable'],
        ['time', 'Module'],
      ],
    },
  },
  {
    place: 'type',
    title: "OR-03b A trait's kind",
    src: ['fn g<T: ‸'],
    expect: { kind: [['Shape', 'Interface']] },
  },
  {
    place: 'grammar',
    title: 'OR-04 Detail',
    src: ['  ‸'],
    expect: {
      detail: [
        ['xs', 'Array<Int>'],
        ['p', 'Pair'],
      ],
    },
  },
  {
    place: 'grammar',
    title: 'OR-05 Function insert text',
    src: ['  ‸'],
    expect: { insert: [['plus', 'plus($0)']] },
  },
  {
    place: 'grammar',
    title: 'OR-06 Docs on resolve',
    src: ['fn twice(n: Int) -> Int:\n  """Doubles `n`."""\n  n * 2\nfn g() -> Int:\n  ‸'],
    tail: '\n  0\n',
    expect: { docs: 'twice' },
  },
  {
    place: ['grammar', 'member'],
    title: 'OR-07 One entry per name',
    src: ['  ‸', '  p.‸'],
    expect: { unique: true },
  },
];

describeScenarios('completion scenarios TR, OR', scenarios);
