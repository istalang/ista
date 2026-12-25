/**
 * Completion scenarios PA of docs/work/done/completion/ (patterns), one test each.
 * A test named `<ID> <title>` pinned with `fails` is a scenario the server does not meet yet
 * (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: 'pattern',
    title: 'PA-01 Start of a case pattern',
    src: ['  match d:\n    case ‸', '  match d:\n    case Approved(by): 1\n    case ‸'],
    expect: {
      has: ['Approved', 'Rejected', 'Expired', '_'],
      lacks: ['xs', 'p', 'plus', 'let', 'if', 'Red', 'and'],
    },
  },
  {
    place: 'pattern',
    title: 'PA-02 Variants already covered come last',
    src: ['  match d:\n    case Approved(by): 1\n    case ‸'],
    expect: {
      before: [
        ['Rejected', 'Approved'],
        ['Expired', 'Approved'],
      ],
    },
  },
  {
    place: 'patternField',
    title: "PA-03 Braces after a variant's name in a pattern",
    src: [
      '  match d:\n    case Rejected{‸',
      '  match d:\n    case Rejected{reason as why, ‸}',
      '  if r is Ok{‸',
    ],
    trigger: '{',
    expect: { lacks: ['by', 'reason', 'value'] },
  },
  {
    place: 'pattern',
    title: 'PA-03c Field labels in a call pattern',
    src: ['  match d:\n    case Rejected(‸', '  match d:\n    case Rejected("legal", ‸'],
    expect: {
      has: ['reason:', '_'],
      lacks: ['xs', 'plus', 'let'],
      insert: [['reason:', 'reason: ']],
    },
  },
  {
    place: 'pattern',
    title: 'PA-03c Field labels in a call pattern after a named one',
    src: ['  match d:\n    case Rejected(reason: "r", ‸'],
    expect: { exact: ['by:'] },
  },
  {
    place: 'pattern',
    title: 'PA-04 After a pattern field',
    src: ['  match cfg:\n    case Cfg{note ‸'],
    expect: { has: ['as', 'is'], lacks: ['xs', 'plus'] },
  },
  {
    place: 'declaredName',
    title: 'PA-05 After as in a pattern',
    src: ['  match cfg:\n    case Cfg{note as ‸'],
    expect: { none: true },
  },
  {
    place: 'pattern',
    title: 'PA-06 After is in a pattern',
    src: ['  match cfg:\n    case Cfg{note is ‸'],
    expect: { has: ['_'], lacks: ['xs', 'plus', 'let'] },
  },
  {
    place: 'grammar',
    title: 'PA-06b After == in a pattern',
    src: ['  match cfg:\n    case Cfg{note == ‸'],
    expect: { has: ['xs', 'plus'], lacks: ['let'] },
  },
  {
    place: 'pattern',
    title: 'PA-07 is outside match',
    src: ['  if r is ‸'],
    expect: { has: ['_', 'Ok', 'Err'], lacks: ['xs', 'let', 'plus'] },
  },
  {
    place: 'pattern',
    title: 'PA-07b is on an optional',
    src: ['  const k = o is ‸'],
    expect: { has: ['_', 'Int', 'None', 'none'], lacks: ['xs', 'let', 'plus', 'true'] },
  },
  {
    place: 'pattern',
    title: 'PA-08 Field labels of Ok in is',
    src: ['  if r is Ok(‸'],
    expect: { has: ['value:', '_'], lacks: ['xs', 'plus', 'let'] },
  },
  {
    place: 'patternField',
    title: "PA-08b Fields of an optional's member in is",
    src: ['  if po is Pair{‸', '  match po:\n    case Pair{‸'],
    trigger: '{',
    expect: { has: ['first', 'second'], lacks: ['xs', 'plus'] },
  },
  {
    place: 'pattern',
    title: 'PA-09 Alternatives and nesting',
    src: ['  match d:\n    case Approved(by) | ‸', '  match cfg:\n    case Cfg{note is ‸'],
    expect: { lacks: ['xs', 'let', 'plus'] },
  },
  {
    place: 'member',
    title: 'PA-10 Qualified variants in a pattern',
    src: ['  match d:\n    case Decision.‸', '  match col:\n    case Color.‸'],
    trigger: '.',
    expect: { lacks: ['let', 'xs'], anyOf: ['Expired', 'Red'] },
  },
  {
    place: 'pattern',
    title: 'PA-11 Literals, tuples, arrays, ranges',
    src: [
      '  match n:\n    case ‸',
      '  match n:\n    case 0..=‸',
      '  match xs:\n    case [first, ...‸',
    ],
    expect: { lacks: ['xs', 'let', 'plus'] },
  },
  {
    place: 'grammar',
    title: 'PA-12 Guard',
    src: ['  match d:\n    case Approved(by) if ‸', '  match n:\n    case x if ‸'],
    expect: { has: ['xs'], lacks: ['let'] },
  },
  {
    place: 'grammar',
    title: 'PA-13 Arm of a match after :',
    src: ['  match d:\n    case Expired: ‸'],
    expect: { has: ['xs'], lacks: ['enum', 'trait', 'import', 'extern', 'case'] },
  },
];

describeScenarios('completion scenarios PA', scenarios);
