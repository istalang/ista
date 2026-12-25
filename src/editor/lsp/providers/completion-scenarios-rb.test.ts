/**
 * Completion scenarios RB of docs/work/done/completion/ (resilience), one test each.
 * A test named `<ID> <title>` pinned with `fails` is a scenario the server does not meet yet
 * (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: 'grammar',
    title: 'RB-01 Empty function body at the end of the file',
    src: ['fn g(a: Int):\n  ‸'],
    expect: { has: ['a', 'plus'] },
  },
  {
    place: 'grammar',
    title: 'RB-02 Empty block in the middle',
    src: [
      '  if n:\n    ‸\n  0',
      '  for i in xs:\n    ‸\n  0',
      '  match d:\n    case Approved(by):\n      ‸\n    case _: 0',
    ],
    expect: { has: ['xs', 'n'] },
  },
  {
    place: 'grammar',
    title: 'RB-02b Bindings in a freshly opened block',
    src: ['  for i in xs:\n    ‸\n  0', '  if r is Ok(y):\n    ‸\n  0'],
    expect: { anyOf: ['i', 'y'] },
  },
  {
    place: 'member',
    title: 'RB-03 Trailing dot with code below',
    src: ['  p.‸\n  let y = 1\n  y', '  xs.‸\n  return 1'],
    trigger: '.',
    expect: { has: [], lacks: ['let', 'xs'], nonEmpty: true },
  },
  {
    place: 'literalField',
    title: 'RB-04 Unclosed literal with code below',
    src: ['  Pair{first: 1, ‸\n  return 1'],
    trigger: ',',
    expect: { has: ['second'], lacks: ['xs'] },
  },
  {
    place: 'callArgument',
    title: 'RB-04b Unclosed call with code below',
    src: ['  plus(1, ‸\n  return 1'],
    trigger: ',',
    expect: { has: ['b:'] },
  },
  {
    place: 'member',
    title: 'RB-05 Errors elsewhere',
    src: [
      'fn broken(:\n  1\n\nfn g(xs: Array<Int>) -> Int:\n  xs.‸\n  0',
      'fn broken() -> Int:\n  let = \n  1\nfn g(p: Pair) -> Int:\n  p.‸\n  0',
    ],
    trigger: '.',
    expect: { nonEmpty: true },
  },
  {
    place: 'member',
    title: 'RB-06 A type error in the same function',
    src: ['  const bad: String = 1\n  p.‸'],
    trigger: '.',
    expect: { has: ['first'] },
  },
  {
    place: 'grammar',
    title: 'RB-07 Empty file',
    src: ['‸'],
    where: 'empty',
    expect: { has: ['fn', 'struct'], lacks: ['let', 'while'] },
  },
  {
    place: 'member',
    title: 'RB-08 Non-BMP characters before the cursor',
    src: ['  const s = "😀"; p.‸'],
    trigger: '.',
    expect: { has: ['first'] },
  },
  {
    place: 'member',
    title: 'RB-09 CRLF line endings',
    src: ['  p.‸\n  0'],
    trigger: '.',
    crlf: true,
    expect: { has: ['first'] },
  },
];

describeScenarios('completion scenarios RB', scenarios);
