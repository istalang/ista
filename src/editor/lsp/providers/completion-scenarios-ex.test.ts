/**
 * Completion scenarios EX of docs/work/done/completion/ (expressions), one test each.
 * A test named `<ID> <title>` pinned with `fails` is a scenario the server does not meet yet
 * (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: [
      'grammar',
      'grammar',
      'grammar',
      'grammar',
      'grammar',
      'grammar',
      'grammar',
      'callArgument',
    ],
    title: 'EX-01 Where an expression starts',
    src: [
      '  let x = ‸',
      '  const x = (‸',
      '  let x = 1 + ‸',
      '  let x = not ‸',
      '  let x = -‸',
      '  let x = a ?? ‸',
      '  let x = [1, ‸]',
      '  return plus(‸',
    ],
    expect: {
      has: ['xs', 'p', 'plus', 'Pair', 'time', 'true', 'none', 'not', 'fn', 'if', 'match'],
      lacks: [
        'let',
        'const',
        'while',
        'for',
        'drop',
        'enum',
        'trait',
        'import',
        'extern',
        'case',
        'elif',
        'else',
        'in',
        'is',
        'and',
        'or',
        'as',
        'Red',
        'Approved',
      ],
    },
  },
  {
    place: 'grammar',
    title: 'EX-02 After a complete operand',
    src: ['  let x = "a" ‸', '  if n + 1 ‸'],
    expect: {
      has: ['and', 'or', 'is', 'in'],
      lacks: ['xs', 'p', 'plus', 'Pair', 'let', 'return', 'true', 'else', 'case'],
    },
  },
  {
    place: 'grammar',
    title: "EX-02b After a short form's head",
    src: [
      '  let x = n ‸',
      '  let x = plus(1) ‸',
      '  if n ‸',
      '  let x = p.first ‸',
      '  let x = xs[0] ‸',
    ],
    expect: {
      has: ['and', 'or', 'is', 'in', 'xs', 'p', 'plus', 'Pair'],
      lacks: ['let', 'return', 'true', 'else', 'case', 'if', 'fn'],
    },
  },
  {
    place: 'grammar',
    title: 'EX-03 After and, or, is, in, ??, ..',
    src: [
      '  let x = n and ‸',
      '  let x = n or ‸',
      '  let x = n in ‸',
      '  let x = o ?? ‸',
      '  let x = 0..‸',
      '  let x = 0..=‸',
    ],
    expect: { has: ['xs', 'plus', 'true'], lacks: ['let', 'while', 'case', 'else'] },
  },
  {
    place: 'grammar',
    title: 'EX-04 After await',
    src: ['  let x = await ‸'],
    where: 'async',
    expect: { has: ['fetch', 'work'], within: { labels: ['fetch', 'work'], k: 5 } },
    fails: true,
  },
  {
    place: 'grammar',
    title: 'EX-05 After *',
    src: ['  let x = *‸'],
    expect: { has: ['l'] },
  },
  {
    place: 'grammar',
    title: 'EX-05b After &',
    src: ['  let z = 1\n  let y = plus(&‸'],
    expect: { has: ['z'], lacks: ['n'] },
  },
  {
    place: 'grammar',
    title: 'EX-06 Inside a block expression',
    src: ['  const a = { const b = 1; b + ‸ }'],
    expect: { has: ['b', 'xs'], lacks: ['let'] },
  },
  {
    place: 'grammar',
    title: 'EX-07 Named lambda sees itself',
    src: ['  const fact = fn f(n: Int) -> Int: ‸'],
    expect: { has: ['f', 'n'] },
  },
];

describeScenarios('completion scenarios EX', scenarios);
