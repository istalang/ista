/**
 * Fixtures of what a stream's statement record answers (protocol/record/record-protocol.ts), for a panel
 * that steps through one with no run: a few steps of the fixture program's
 * `welcome` (testing/fixture/main.ista), and the stack at the last of them.
 */

import type { StretchPlaces } from '../protocol/page-commands.ts';
import type { StepsAnswer, VariablesAnswer } from '../protocol/record/record-protocol.ts';

const main = '/pkg/main';

/** The first steps of the context `welcome`: its call, two statements, and a library call. */
export const stepsFixture: StepsAnswer = {
  first: 0,
  steps: [
    {
      step: 0,
      frame: 0,
      kind: 'call',
      function: '/pkg/main.welcome',
      parent: undefined,
      whose: 'author',
      inputs: ['ada@example.com'],
    },
    {
      step: 1,
      frame: 0,
      kind: 'statement',
      site: { function: '/pkg/main.welcome', module: main, line: 17, column: 3, whose: 'author' },
      changed: [],
      over: 4,
    },
    {
      step: 2,
      frame: 1,
      kind: 'call',
      function: '/std/runtime.delegate',
      parent: 0,
      whose: 'std',
      inputs: undefined,
    },
    {
      step: 3,
      frame: 1,
      kind: 'return',
      value: { kind: 'future', id: 1, of: { kind: 'job' } },
    },
    {
      step: 4,
      frame: 0,
      kind: 'statement',
      site: { function: '/pkg/main.welcome', module: main, line: 18, column: 3, whose: 'author' },
      changed: [{ name: 'to', value: 'ada@example.com' }],
    },
  ],
};

/** The stack of `welcome` at the last step of `stepsFixture`. */
export const variablesFixture: VariablesAnswer = {
  step: 4,
  stack: [
    {
      frame: 0,
      function: '/pkg/main.welcome',
      whose: 'author',
      site: { function: '/pkg/main.welcome', module: main, line: 18, column: 3, whose: 'author' },
      variables: [{ name: 'to', value: 'ada@example.com' }],
    },
  ],
};

/** The places of the context `welcome` awaiting, its first moment numbered 1: its first line, and its stop. */
export const placesFixture: readonly StretchPlaces[] = [
  { moment: 1, places: [{ moment: 2, step: 1 }, { moment: 3 }], ran: true },
];
