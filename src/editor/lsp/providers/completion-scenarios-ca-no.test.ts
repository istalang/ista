/**
 * Completion scenarios CA, NO of docs/work/done/completion/ (calls; where nothing is offered), one test
 * each. A test named `<ID> <title>` pinned with `fails` is a scenario the server does not meet yet
 * (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: 'callArgument',
    title: 'CA-01 First argument',
    src: ['  plus(‸', '  p.sum(‸', '  xs.push(‸'],
    expect: { has: ['xs', 'plus'], lacks: ['let', 'while'] },
  },
  {
    place: 'callArgument',
    title: 'CA-02 Named-argument items',
    src: ['  plus(‸'],
    expect: { insert: [['a:', 'a: ']], has: ['a:', 'b:'] },
  },
  {
    place: 'callArgument',
    title: 'CA-03 After a comma in a call',
    src: ['  plus(1, ‸', '  plus(1,‸'],
    trigger: ',',
    expect: { has: ['b:'], lacks: ['a:'] },
  },
  {
    place: 'callArgument',
    title: 'CA-03b After ,  in a call (space typed)',
    src: ['  plus(1, ‸'],
    trigger: ' ',
    expect: { has: ['b:'], lacks: ['a:'] },
  },
  {
    place: 'callArgument',
    title: 'CA-04 After a named argument',
    src: ['  plus(b: 2, ‸'],
    expect: { has: ['a:'], lacks: ['b:'] },
  },
  {
    place: 'grammar',
    title: 'CA-05 Value after name: ',
    src: ['  plus(b: ‸'],
    trigger: ' ',
    expect: { has: ['n', 'xs'], lacks: ['a:', 'b:'] },
  },
  {
    place: 'callArgument',
    title: 'CA-06 Nested calls',
    src: ['  plus(plus(1, ‸), ', '  plus(plus(1), ‸'],
    trigger: ',',
    expect: { has: ['b:'] },
  },
  {
    place: 'callArgument',
    title: 'CA-07 Function-value call',
    src: ['  const f = fn(q: Int): q\n  f(‸'],
    expect: { has: ['xs'], lacks: ['q:', 'let'] },
  },
  {
    place: 'callArgument',
    title: 'CA-08 Rest and spread',
    src: ['  logAll("a", ‸'],
    expect: { has: ['...', 'xs'] },
  },
  {
    place: 'grammar',
    title: 'CA-09 Reference arguments',
    src: ['  let z = 1\n  bump(&‸'],
    expect: { has: ['z'], lacks: ['n'] },
  },
  {
    place: 'callArgument',
    title: 'CA-10 Conversions and generic calls',
    src: ['  Float(‸', '  json.stringify(‸'],
    expect: { has: ['xs'], lacks: ['let'] },
  },
  {
    place: 'grammar',
    title: 'CA-11 Call result is complete, a space after',
    src: ['  plus(1) ‸'],
    expect: { has: ['and', 'or', 'is', 'in', 'xs', 'plus'], lacks: ['let', 'true'] },
  },
  {
    place: 'callArgument',
    title: 'CA-12 Unresolved callee',
    src: ['  nope(‸'],
    expect: { has: ['xs', 'plus'], lacks: ['let'] },
  },
  {
    place: 'nothing',
    title: 'NO-01 Inside a comment',
    src: ['  # note ‸', '  const a = 1  # use ‸', '# top ‸'],
    expect: { none: true },
  },
  {
    place: 'stringText',
    title: 'NO-02 Inside a string',
    src: ['  const s = "ab‸"', "  const s = 'ab‸'", '  const s = "ab‸', '  const s = "a\\n‸"'],
    expect: { none: true },
  },
  {
    place: 'nothing',
    title: 'NO-03 Inside a number',
    src: ['  const a = 12‸', '  const a = 0x1‸', '  const a = 1_‸', '  const a = 3.1‸'],
    expect: { none: true },
  },
  {
    place: 'member',
    title: 'NO-05 Dot where no member can stand',
    src: ['  1 + p.‸', '  nope.‸', '  "a" .‸'],
    trigger: '.',
    expect: { lacks: ['let', 'xs', 'plus'] },
  },
  {
    place: ['grammar', 'declaredName', 'grammar', 'declaredName'],
    title: 'NO-06 Triggers outside their positions',
    src: ['  const a = [1, ‸', '  const f = fn(a, ‸', '  struct S { a: Int, ‸', 'fn g(a: Int, ‸'],
    trigger: ',',
    expect: { none: true },
  },
  {
    place: 'grammar',
    title: 'NO-07 After a closing bracket, adjacent',
    src: ['  plus(1)‸', '  xs[0]‸', '  [1]‸'],
    expect: { none: true },
  },
  {
    place: 'grammar',
    title: 'NO-08 Space trigger elsewhere',
    src: ['  const a = 1 ‸', '  if n: ‸', '  return ‸', 'fn g() ‸'],
    trigger: ' ',
    expect: { none: true },
  },
  {
    place: 'grammar',
    title: 'NO-09 Block-opening colon',
    src: ['  if n:‸', 'fn g():‸'],
    trigger: ':',
    expect: { none: true },
  },
];

describeScenarios('completion scenarios CA, NO', scenarios);
