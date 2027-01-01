/**
 * The playground's examples (examples.ts): each one's program builds as the page builds it,
 * clean; every external call it declares is implemented by the host modules it lists or is one a
 * person can answer (an asynchronous one, which waits); and its `main`, started as the page starts
 * it on those modules and answered as a person would, comes to the end its program writes. So no
 * example opens on an error, refuses its start, or stops on an answer its program can't read.
 */

import { exampleBuild } from 'ista-playground/web/page-program';
import { exampleStarted } from 'ista-playground/web/testing/example-started.test-kit';
import { expect, it } from 'vitest';
import { examples } from './examples.ts';
import { played, playedOut } from './examples-played.test-kit.ts';
import { hosts } from './hosts.ts';

const isHeld = (address: string): address is keyof typeof hosts => Object.hasOwn(hosts, address);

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
  const { starts } = await playedOut(await exampleStarted(build, hosts), answers);
  expect(starts.get('main')).toMatchObject({ state: 'returned', returned });
});
