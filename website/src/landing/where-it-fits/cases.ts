/**
 * The processes the landing shows Ista fitting: each one's words, its program (parts of a file
 * under `programs/`, and the line its picture is about) and its run, drawn in hundredths.
 */

import { lane, type Run } from '../lanes/run.ts';

export interface UseCase {
  readonly name: string;
  readonly title: string;
  readonly text: string;
  /** What a team no longer builds. */
  readonly replaces: readonly string[];
  readonly program: {
    readonly file: string;
    readonly parts: readonly string[];
    /** Words only the marked line holds. */
    readonly marked: string;
  };
  readonly run: Run;
  /** How the run ended. */
  readonly end: string;
}

export const useCases: readonly UseCase[] = [
  {
    name: 'Approvals',
    title: 'The screens and the process, in one program.',
    text: 'Dana gets a request, a reminder each morning, and five days to answer. Sam’s screen and hers show the one process behind them.',
    replaces: ['state table', 'reminder job', 'timeout sweeper'],
    program: {
      file: 'approval/leave.ista',
      parts: ['decide', 'reminders'],
      marked: 'await select',
    },
    run: {
      length: 100,
      ticks: [
        [0, 'Mon 09:00'],
        [34, 'Tue 09:00'],
        [68, 'Wed 09:00'],
        [86, '14:00'],
      ],
      lanes: [
        {
          ...lane(
            'decide',
            0,
            [
              ['lives', 0, 90],
              ['runs', 0, 3],
              ['runs', 86, 90],
            ],
            [
              ['saved', 3],
              ['done', 90],
            ],
          ),
          note: [90, 'approved'],
        },
        {
          ...lane(
            'remindDaily',
            1,
            [
              ['lives', 6, 90],
              ['runs', 6, 8],
              ['runs', 34, 37],
              ['runs', 68, 71],
            ],
            [
              ['saved', 8],
              ['saved', 37],
              ['saved', 71],
              ['withdrawn', 90],
            ],
          ),
          note: [90, 'withdrawn'],
        },
        {
          ...lane('time.delay(5d)', 1, [['lives', 6, 86]], [['withdrawn', 86]]),
          note: [86, 'withdrawn'],
        },
      ],
      calls: [
        [0, 1, 3, 6],
        [0, 2, 3, 6],
      ],
      returns: [],
    },
    end: 'Dana answers on Wednesday. Her reminders and the deadline go with the call.',
  },
  {
    name: 'Payments',
    title: 'Orders that undo themselves.',
    text: 'Each step is written beside what undoes it. When a later one fails, the finished ones are undone in reverse, however many days have passed.',
    replaces: ['saga orchestrator', 'compensation queue', 'retry job'],
    program: { file: 'payment/order.ista', parts: ['fulfil'], marked: 'bookCourier(parcel)' },
    run: {
      length: 100,
      ticks: [
        [0, 'Order placed'],
        [25, 'Days pass'],
        [62, 'Warehouse packs'],
      ],
      lanes: [
        lane(
          'fulfil',
          0,
          [
            ['lives', 0, 96],
            ['runs', 0, 23],
            ['runs', 62, 96],
          ],
          [
            ['saved', 23],
            ['failed', 96],
          ],
        ),
        lane('reserveStock', 1, [['runs', 5, 8]], [['done', 8]]),
        lane('chargeCard', 1, [['runs', 14, 17]], [['done', 17]]),
        lane('parcels.receive', 1, [['lives', 25, 60]], [['done', 60]]),
        lane('bookCourier', 1, [['runs', 66, 69]], [['failed', 69]]),
        lane('refundCard', 1, [['undoes', 75, 78]], [['undone', 78]]),
        lane('releaseStock', 1, [['undoes', 84, 87]], [['undone', 87]]),
      ],
      calls: [
        [0, 1, 3, 5],
        [0, 2, 12, 14],
        [0, 3, 23, 25],
        [0, 4, 64, 66],
        [0, 5, 73, 75],
        [0, 6, 82, 84],
      ],
      returns: [
        [0, 1, 8, 10],
        [0, 2, 17, 19],
        [0, 3, 60, 62],
        [0, 4, 69, 71],
        [0, 5, 78, 80],
        [0, 6, 87, 89],
      ],
    },
    end: 'It returns the error, with the card refunded and the stock released.',
  },
  {
    name: 'AI agents',
    title: 'Agents that wait for people, mid-thought.',
    text: 'A slow tool takes an hour and a reviewer takes a day. The agent waits with everything it knows saved, and carries on from the same line.',
    replaces: ['job poller', 'context store', 'webhook glue'],
    program: {
      file: 'agent/research.ista',
      parts: ['research'],
      marked: '    review = await reviewOf(draft)',
    },
    run: {
      length: 100,
      ticks: [
        [0, 'Start'],
        [16, 'waits 6h 12m'],
        [40, 'waits 47m'],
        [64, 'waits 19h 00m'],
      ],
      lanes: [
        lane(
          'research',
          0,
          [
            ['lives', 0, 97],
            ['runs', 0, 2],
            ['runs', 12, 14],
            ['runs', 36, 38],
            ['runs', 48, 50],
            ['runs', 60, 62],
            ['runs', 93, 97],
          ],
          [
            ['saved', 2],
            ['saved', 14],
            ['saved', 38],
            ['saved', 50],
            ['saved', 62],
            ['done', 97],
          ],
        ),
        lane(
          'write',
          1,
          [['runs', 4, 10]],
          [
            ['asked', 6],
            ['done', 10],
          ],
        ),
        lane(
          'reviewOf',
          1,
          [['runs', 16, 34]],
          [
            ['asked', 18],
            ['done', 34],
          ],
        ),
        lane(
          'search',
          1,
          [['runs', 40, 46]],
          [
            ['asked', 42],
            ['done', 46],
          ],
        ),
        lane(
          'write',
          1,
          [['runs', 52, 58]],
          [
            ['asked', 54],
            ['done', 58],
          ],
        ),
        lane(
          'reviewOf',
          1,
          [['runs', 64, 91]],
          [
            ['asked', 66],
            ['done', 91],
          ],
        ),
      ],
      calls: [
        [0, 1, 2, 4],
        [0, 2, 14, 16],
        [0, 3, 38, 40],
        [0, 4, 50, 52],
        [0, 5, 62, 64],
      ],
      returns: [
        [0, 1, 10, 12],
        [0, 2, 34, 36],
        [0, 3, 46, 48],
        [0, 4, 58, 60],
        [0, 5, 91, 93],
      ],
    },
    end: 'It waited 1d 1h, with no process kept alive for it.',
  },
  {
    name: 'Rollouts',
    title: 'Rollouts that go back, in order.',
    text: 'One region at a time, each behind a health check. At the first failure every region so far goes back, even if the process running the rollout restarted halfway.',
    replaces: ['pipeline graph', 'rollback runbook', 'lock file'],
    program: {
      file: 'landing/rollout.ista',
      parts: ['rollout'],
      marked: 'await healthy',
    },
    run: {
      length: 100,
      ticks: [
        [0, 'Release v2.4.0'],
        [56, 'ap-south fails its check'],
      ],
      lanes: [
        lane(
          'rollout',
          0,
          [
            ['lives', 0, 92],
            ['runs', 0, 2],
            ['runs', 18, 20],
            ['runs', 36, 38],
            ['runs', 56, 92],
          ],
          [
            ['saved', 2],
            ['saved', 20],
            ['saved', 38],
            ['failed', 92],
          ],
        ),
        lane(
          'us-east',
          1,
          [
            ['runs', 4, 16],
            ['undoes', 80, 83],
          ],
          [
            ['asked', 7],
            ['done', 16],
            ['undone', 83],
          ],
        ),
        lane(
          'eu-west',
          1,
          [
            ['runs', 22, 34],
            ['undoes', 70, 73],
          ],
          [
            ['asked', 25],
            ['done', 34],
            ['undone', 73],
          ],
        ),
        lane(
          'ap-south',
          1,
          [
            ['runs', 40, 54],
            ['undoes', 60, 63],
          ],
          [
            ['asked', 43],
            ['failed', 54],
            ['undone', 63],
          ],
        ),
        { ...lane('sa-east', 1, [], []), note: [0, 'never deployed'] },
      ],
      calls: [
        [0, 1, 2, 4],
        [0, 2, 20, 22],
        [0, 3, 38, 40],
        [0, 3, 58, 60],
        [0, 2, 68, 70],
        [0, 1, 78, 80],
      ],
      returns: [
        [0, 1, 16, 18],
        [0, 2, 34, 36],
        [0, 3, 54, 56],
        [0, 3, 63, 65],
        [0, 2, 73, 75],
        [0, 1, 83, 85],
      ],
    },
    end: 'Every region is back on the last version.',
  },
];
