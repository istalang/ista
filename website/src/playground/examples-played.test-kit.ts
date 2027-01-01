/**
 * The playground's examples played as a person plays them, for the tests of their runs
 * (examples.test.ts, steps-undone.test.ts): what is answered each call left to the person, and
 * the run taken to its end by those answers.
 */

import type { sessionTest } from '@istalang/ista/playground/testing/run';

/** How each example is played: what a person answers each call left to them, and what `main` gives. */
export const played: Readonly<
  Record<string, { readonly answers: Readonly<Record<string, string>>; readonly returned: unknown }>
> = {
  leave: {
    answers: {
      '/pkg/main.askManager(/pkg/main.LeaveRequest)': '{"approved":true,"by":"mina","note":null}',
    },
    returned: { kind: 'array', items: ['approved', 'approved'], length: 2 },
  },
  order: {
    answers: { '/pkg/main.deliver(String, Int)': '{"_type":"Ok","value":"the door"}' },
    returned: 'delivered to the door',
  },
  rollout: {
    answers: { '/pkg/main.deploy(String, String)': '{"_type":"Ok","value":12}' },
    returned: '2.4 is out',
  },
  timer: { answers: {}, returned: { kind: 'int', text: '0' } },
};

type Played = ReturnType<typeof sessionTest>;

/** Answers each call left to the person as `answers` say, until the run ends; the view then. */
export async function playedOut(
  { until, done }: Pick<Played, 'until' | 'done'>,
  answers: Readonly<Record<string, string>>,
): Promise<Awaited<ReturnType<Played['until']>>> {
  const viewed = await until(
    'a call left to the person, or the end',
    ({ run, calls }) =>
      run?.life === 'ended' || [...calls.values()].some(({ toAnswer }) => toAnswer),
  );
  if (viewed.run?.life === 'ended') {
    return viewed;
  }
  await Promise.all(
    [...viewed.calls.values()]
      .filter(({ toAnswer }) => toAnswer)
      .map(({ call, key }) =>
        done({ kind: 'answer', call, outcome: { kind: 'value', json: answers[key] ?? '' } }),
      ),
  );
  return playedOut({ until, done }, answers);
}
