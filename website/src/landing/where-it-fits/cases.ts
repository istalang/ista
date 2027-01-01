/**
 * The processes the landing shows Ista fitting: each one's words, its program (parts of a file
 * under `programs/`, and the line its picture is about) and its run, drawn in hundredths.
 */

import type { Run } from '../lanes/run.ts';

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
          name: 'decide',
          depth: 0,
          segments: [
            ['lives', 0, 90],
            ['runs', 0, 3],
            ['runs', 86, 90],
          ],
          marks: [
            ['saved', 3],
            ['done', 90],
          ],
          note: [90, 'approved'],
        },
        {
          name: 'remindDaily',
          depth: 1,
          segments: [
            ['lives', 6, 90],
            ['runs', 6, 8],
            ['runs', 34, 37],
            ['runs', 68, 71],
          ],
          marks: [
            ['saved', 8],
            ['saved', 37],
            ['saved', 71],
            ['withdrawn', 90],
          ],
          calledAt: [3],
          note: [90, 'withdrawn'],
        },
        {
          name: 'time.delay(5d)',
          depth: 1,
          segments: [['lives', 6, 86]],
          marks: [['withdrawn', 86]],
          calledAt: [3],
          note: [86, 'withdrawn'],
        },
      ],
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
        {
          name: 'fulfil',
          depth: 0,
          segments: [
            ['lives', 0, 96],
            ['runs', 0, 23],
            ['runs', 62, 96],
          ],
          marks: [
            ['saved', 23],
            ['failed', 96],
          ],
        },
        {
          name: 'reserveStock',
          depth: 1,
          segments: [['runs', 5, 8]],
          marks: [['done', 8]],
          calledAt: [3],
          answeredAt: [10],
        },
        {
          name: 'chargeCard',
          depth: 1,
          segments: [['runs', 14, 17]],
          marks: [['done', 17]],
          calledAt: [12],
          answeredAt: [19],
        },
        {
          name: 'parcels.receive',
          depth: 1,
          segments: [['lives', 25, 60]],
          marks: [['done', 60]],
          calledAt: [23],
          answeredAt: [62],
        },
        {
          name: 'bookCourier',
          depth: 1,
          segments: [['runs', 66, 69]],
          marks: [['failed', 69]],
          calledAt: [64],
          answeredAt: [71],
        },
        {
          name: 'refundCard',
          depth: 1,
          segments: [['undoes', 75, 78]],
          marks: [['undone', 78]],
          calledAt: [73],
          answeredAt: [80],
        },
        {
          name: 'releaseStock',
          depth: 1,
          segments: [['undoes', 84, 87]],
          marks: [['undone', 87]],
          calledAt: [82],
          answeredAt: [89],
        },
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
        {
          name: 'research',
          depth: 0,
          segments: [
            ['lives', 0, 97],
            ['runs', 0, 2],
            ['runs', 12, 14],
            ['runs', 36, 38],
            ['runs', 48, 50],
            ['runs', 60, 62],
            ['runs', 93, 97],
          ],
          marks: [
            ['saved', 2],
            ['saved', 14],
            ['saved', 38],
            ['saved', 50],
            ['saved', 62],
            ['done', 97],
          ],
        },
        {
          name: 'write',
          depth: 1,
          segments: [['runs', 4, 10]],
          marks: [
            ['asked', 6],
            ['done', 10],
          ],
          calledAt: [2],
          answeredAt: [12],
        },
        {
          name: 'reviewOf',
          depth: 1,
          segments: [['runs', 16, 34]],
          marks: [
            ['asked', 18],
            ['done', 34],
          ],
          calledAt: [14],
          answeredAt: [36],
        },
        {
          name: 'search',
          depth: 1,
          segments: [['runs', 40, 46]],
          marks: [
            ['asked', 42],
            ['done', 46],
          ],
          calledAt: [38],
          answeredAt: [48],
        },
        {
          name: 'write',
          depth: 1,
          segments: [['runs', 52, 58]],
          marks: [
            ['asked', 54],
            ['done', 58],
          ],
          calledAt: [50],
          answeredAt: [60],
        },
        {
          name: 'reviewOf',
          depth: 1,
          segments: [['runs', 64, 91]],
          marks: [
            ['asked', 66],
            ['done', 91],
          ],
          calledAt: [62],
          answeredAt: [93],
        },
      ],
    },
    end: 'It waited 1d 2h, with no process kept alive for it.',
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
        {
          name: 'rollout',
          depth: 0,
          segments: [
            ['lives', 0, 92],
            ['runs', 0, 2],
            ['runs', 18, 20],
            ['runs', 36, 38],
            ['runs', 56, 92],
          ],
          marks: [
            ['saved', 2],
            ['saved', 20],
            ['saved', 38],
            ['failed', 92],
          ],
        },
        {
          name: 'us-east',
          depth: 1,
          segments: [
            ['runs', 4, 16],
            ['undoes', 80, 83],
          ],
          marks: [
            ['asked', 7],
            ['done', 16],
            ['undone', 83],
          ],
          calledAt: [2, 78],
          answeredAt: [18, 85],
        },
        {
          name: 'eu-west',
          depth: 1,
          segments: [
            ['runs', 22, 34],
            ['undoes', 70, 73],
          ],
          marks: [
            ['asked', 25],
            ['done', 34],
            ['undone', 73],
          ],
          calledAt: [20, 68],
          answeredAt: [36, 75],
        },
        {
          name: 'ap-south',
          depth: 1,
          segments: [
            ['runs', 40, 54],
            ['undoes', 60, 63],
          ],
          marks: [
            ['asked', 43],
            ['failed', 54],
            ['undone', 63],
          ],
          calledAt: [38, 58],
          answeredAt: [56, 65],
        },
        { name: 'sa-east', depth: 1, segments: [], marks: [], note: [0, 'never deployed'] },
      ],
    },
    end: 'Every region is back on the last version.',
  },
];
