/**
 * The playground's examples (examples.ts): each one's program builds as the page builds it,
 * clean; every external call it declares is implemented by the host modules it lists or is one a
 * person can answer (an asynchronous one, which waits); and its `main`, started as the page starts
 * it on those modules and answered as a person would, comes to the end its program writes. So no
 * example opens on an error, refuses its start, or stops on an answer its program can't read.
 */

import { exampleBuild } from 'ista-playground/web/page-program';
import { bundleImport } from 'ista-playground/web/runner-host';
import { expect, it } from 'vitest';
import { pairedRunner } from '../../../src/playground/runner/paired-runner.test-kit.ts';
import { sessionTest } from '../../../src/playground/session/session.test-kit.ts';
import { whenTestDone } from '../../../test/teardowns.ts';
import { examples } from './examples.ts';
import { hosts } from './hosts.ts';

const isHeld = (address: string): address is keyof typeof hosts => Object.hasOwn(hosts, address);

/** How each example is played: what a person answers each call left to them, and what `main` gives. */
const played: Readonly<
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
async function playedOut(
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

it.each(examples)('builds “$title” clean and plays it to its end', async (example) => {
  const { answers, returned } = played[example.id] ?? { answers: {}, returned: '' };
  const build = exampleBuild(example);
  expect(build.diagnostics).toEqual([]);
  if (build.kind !== 'built') {
    throw new Error(`${example.title} did not build.`);
  }
  expect(build.main).toBeDefined();
  expect(example.hosts.filter((address) => !isHeld(address))).toEqual([]);
  const implemented = await Promise.all(example.hosts.filter(isHeld).map((host) => hosts[host]()));
  // Every external call is its host module's, or a person's to answer, and none is both.
  const answered = [
    ...implemented.flatMap((module) => Object.keys(module.default)),
    ...Object.keys(answers),
  ];
  expect(new Set(answered)).toEqual(new Set(build.interface.externs.map(({ key }) => key)));
  expect(answered).toHaveLength(build.interface.externs.length);
  const left = build.interface.externs.filter(({ key }) => Object.hasOwn(answers, key));
  expect(left.filter((extern) => !extern.async)).toEqual([]);

  // The run: the clock is the session's, so an example's hours pass as play jumps them.
  const session = sessionTest(build, { runners: () => pairedRunner(bundleImport(hosts)) });
  whenTestDone(session.close);
  await session.until('the build to be taken', ({ build: shown }) => shown?.taken !== undefined);
  await session.startMain();
  const { starts } = await playedOut(session, answers);
  expect(starts.get('main')).toMatchObject({ state: 'returned', returned });
});
