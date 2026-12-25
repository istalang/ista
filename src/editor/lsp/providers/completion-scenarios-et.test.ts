/**
 * Completion scenarios ET of docs/work/done/completion/ (expected type), one test each.
 * A test named `<ID> <title>` pinned with `fails` is a scenario the server does not meet yet
 * (completion-scenarios.test-kit.ts).
 */

import { describeScenarios, type Scenario } from './completion-scenarios.test-kit.ts';

const scenarios: readonly Scenario[] = [
  {
    place: 'grammar',
    title: 'ET-01 Field value',
    src: ['  Cfg{color: ‸', '  Cfg{n: 1, color: ‸}'],
    expect: {
      has: ['Red', 'Green', 'Blue', 'Color'],
      lacks: ['Approved'],
      within: { labels: ['Red', 'Green', 'Blue', 'col'], k: 5 },
      preselect: 'col',
    },
  },
  {
    place: 'callArgument',
    title: 'ET-02 Call argument',
    src: ['  paint(‸', '  paint(Color.Red, ‸'],
    expect: { has: ['col'], anyPreselect: true },
  },
  {
    place: 'grammar',
    title: 'ET-03 return',
    src: ['fn g() -> Color:\n  return ‸', 'fn g() -> Color:\n  ‸'],
    expect: { has: ['Red', 'Green', 'Blue'] },
  },
  {
    place: 'grammar',
    title: 'ET-04 Annotated declaration',
    src: ['  let c: Color = ‸', '  const c: Color = ‸'],
    expect: { has: ['Red', 'Green', 'Blue'], lacks: ['Approved'], preselect: 'col' },
  },
  {
    place: 'grammar',
    title: 'ET-05 Assignment',
    src: ['  let c: Color = col\n  c = ‸', '  let k = cfg\n  k.color = ‸'],
    expect: { has: ['Red', 'Green', 'Blue'] },
  },
  {
    place: 'grammar',
    title: 'ET-06 Comparison',
    src: ['  let b = col == ‸', '  let b = cfg.color != ‸'],
    expect: { has: ['Red', 'Green', 'Blue'] },
  },
  {
    place: 'grammar',
    title: 'ET-07 Optional expectation',
    src: ['  Cfg{color: col, n: 1, note: ‸', '  let x: Color? = ‸'],
    expect: { has: ['none', 'true'] },
  },
  {
    place: 'grammar',
    title: 'ET-08 Collection elements',
    src: [
      '  const cs: Array<Color> = [‸',
      '  const cs: Array<Color> = [Color.Red, ‸',
      '  const cm: Map<String, Color> = ["a": ‸',
    ],
    expect: { has: ['Red', 'Green', 'Blue'] },
  },
  {
    place: 'grammar',
    title: 'ET-09 Variant payload fields',
    src: ['  Decision.Rejected(by: "x", reason: ‸', '  const e: Decision = Rejected(by: ‸'],
    expect: { has: ['xs'] },
  },
  {
    place: 'grammar',
    title: 'ET-10 Boolean expectation',
    src: ['  let b: Bool = ‸', '  if ‸'],
    expect: { within: { labels: ['true', 'false'], k: 4 } },
  },
  {
    place: 'grammar',
    title: 'ET-11 No expected type, no bare variants',
    src: ['  let x = ‸', '  let x = [1, 2].map(fn v: ‸'],
    expect: { lacks: ['Red', 'Green', 'Blue', 'Approved', 'Rejected', 'Expired'] },
  },
  {
    place: 'grammar',
    title: 'ET-12 Default parameter',
    src: ['fn g(c: Color = ‸'],
    expect: { has: ['Red', 'Green', 'Blue'] },
  },
  {
    place: 'grammar',
    title: 'ET-13 Call result chosen by expected type',
    src: ['  let x: Int = ‸'],
    expect: { within: { labels: ['n'], k: 3 } },
  },
];

describeScenarios('completion scenarios ET', scenarios);
