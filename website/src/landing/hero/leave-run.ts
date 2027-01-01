/**
 * The playground's leave example, a day and a half of it, as the hero's picture: two requests wait
 * for their managers, and the first is answered at `now`. Time is in twenty-ninths of the picture.
 */

import type { Run } from '../lanes/run.ts';

export const leaveRun: Run = {
  length: 29,
  now: 11,
  ticks: [
    [0, 'Mon 09:00'],
    [11, 'Mon 14:20'],
    [21, 'Tue 10:05'],
  ],
  lanes: [
    {
      name: 'main',
      depth: 0,
      segments: [
        ['runs', 0, 1],
        ['waits', 1, 18],
        ['runs', 18, 19],
        ['waits', 19, 28],
        ['runs', 28, 29],
      ],
      marks: [
        ['asked', 1],
        ['asked', 19],
        ['done', 29],
      ],
    },
    {
      name: 'requestLeave(sara)',
      depth: 1,
      segments: [
        ['lives', 2, 17],
        ['runs', 2, 3],
        ['runs', 11, 12],
        ['runs', 16, 17],
      ],
      marks: [
        ['saved', 3],
        ['saved', 12],
        ['done', 17],
      ],
      calledAt: [1],
      answeredAt: [18],
    },
    {
      name: 'askManager(sara)',
      depth: 2,
      segments: [['runs', 6, 10]],
      marks: [
        ['asked', 7],
        ['done', 10],
      ],
      calledAt: [3],
      answeredAt: [11],
    },
    {
      name: 'notify(sara)',
      depth: 2,
      segments: [['runs', 13, 15]],
      marks: [
        ['asked', 14],
        ['done', 15],
      ],
      calledAt: [12],
      answeredAt: [16],
    },
    {
      name: 'requestLeave(reza)',
      depth: 1,
      segments: [
        ['lives', 4, 27],
        ['runs', 4, 5],
        ['runs', 21, 22],
        ['runs', 26, 27],
      ],
      marks: [
        ['saved', 5],
        ['saved', 22],
        ['done', 27],
      ],
      calledAt: [1],
      answeredAt: [28],
    },
    {
      name: 'askManager(reza)',
      depth: 2,
      segments: [['runs', 7, 20]],
      marks: [
        ['asked', 8],
        ['done', 20],
      ],
      calledAt: [5],
      answeredAt: [21],
    },
    {
      name: 'notify(reza)',
      depth: 2,
      segments: [['runs', 23, 25]],
      marks: [
        ['asked', 24],
        ['done', 25],
      ],
      calledAt: [22],
      answeredAt: [26],
    },
  ],
};
