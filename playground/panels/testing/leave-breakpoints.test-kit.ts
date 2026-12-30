/** Two breakpoints of the leave program (leave.test-kit.ts), one on a line with no statement. */

import type { EventOf } from '@istalang/ista/playground';

export const module = '/pkg/main';

export const held: EventOf<'breakpoints'> = {
  kind: 'breakpoints',
  at: [
    { module, line: 12, on: true, stands: true },
    { module, line: 18, on: true, stands: false },
  ],
  on: true,
};
