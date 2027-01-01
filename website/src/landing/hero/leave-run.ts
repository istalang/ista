/**
 * The playground's leave example, a day and a half of it, as the hero's picture: two requests wait
 * for their managers, and the first is answered at `now`. Time is in twenty-ninths of the picture.
 */

import { lane, type Run } from '../lanes/run.ts';

export const leaveRun: Run = {
  length: 29,
  now: 11,
  ticks: [
    [0, 'Mon 09:00'],
    [11, 'Mon 14:20'],
    [21, 'Tue 10:05'],
  ],
  lanes: [
    lane(
      'main',
      0,
      [
        ['runs', 0, 1],
        ['waits', 1, 18],
        ['runs', 18, 19],
        ['waits', 19, 28],
        ['runs', 28, 29],
      ],
      [
        ['asked', 1],
        ['asked', 19],
        ['done', 29],
      ],
    ),
    lane(
      'requestLeave(sara)',
      1,
      [
        ['lives', 2, 17],
        ['runs', 2, 3],
        ['runs', 11, 12],
        ['runs', 16, 17],
      ],
      [
        ['saved', 3],
        ['saved', 12],
        ['done', 17],
      ],
    ),
    lane(
      'askManager(sara)',
      2,
      [['runs', 6, 10]],
      [
        ['asked', 7],
        ['done', 10],
      ],
    ),
    lane(
      'notify(sara)',
      2,
      [['runs', 13, 15]],
      [
        ['asked', 14],
        ['done', 15],
      ],
    ),
    lane(
      'requestLeave(reza)',
      1,
      [
        ['lives', 4, 27],
        ['runs', 4, 5],
        ['runs', 21, 22],
        ['runs', 26, 27],
      ],
      [
        ['saved', 5],
        ['saved', 22],
        ['done', 27],
      ],
    ),
    lane(
      'askManager(reza)',
      2,
      [['runs', 7, 20]],
      [
        ['asked', 8],
        ['done', 20],
      ],
    ),
    lane(
      'notify(reza)',
      2,
      [['runs', 23, 25]],
      [
        ['asked', 24],
        ['done', 25],
      ],
    ),
  ],
  calls: [
    [0, 1, 1, 2],
    [0, 4, 1, 4],
    [1, 2, 3, 6],
    [4, 5, 5, 7],
    [1, 3, 12, 13],
    [4, 6, 22, 23],
  ],
  returns: [
    [1, 2, 10, 11],
    [1, 3, 15, 16],
    [0, 1, 17, 18],
    [4, 5, 20, 21],
    [4, 6, 25, 26],
    [0, 4, 27, 28],
  ],
};
