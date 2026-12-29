/**
 * The playground's examples (examples.ts): each one's program builds as the page builds it,
 * clean, every external call it declares is implemented by the host modules it lists, and its
 * `main`, started as the page starts it on those modules, comes to the end its program writes.
 * So no example opens on an error, refuses its start, or stops on an answer of its host module
 * that its program can't read.
 */

import { platformImport, rootHost } from '@istalang/ista/playground';
import { pageProgram } from 'ista-playground/web/page-program';
import { expect, it } from 'vitest';
import { pairedRunner } from '../../../src/playground/runner/paired-runner.test-kit.ts';
import { sessionTest } from '../../../src/playground/session/session.test-kit.ts';
import { whenTestDone } from '../../../test/teardowns.ts';
import { examples } from './examples.ts';
import { hosts } from './hosts.ts';

const isHeld = (address: string): address is keyof typeof hosts => Object.hasOwn(hosts, address);

/** What each example's `main` gives, as a page shows a result. */
const results: Readonly<Record<string, string>> = {
  order: '"paid as 1"',
  rollout: '"2.4 is out"',
  timer: '0',
};

it.each(examples)('builds “$title” clean and runs it to its end', async (example) => {
  const { build } = pageProgram(example.text).built();
  expect(build.diagnostics).toEqual([]);
  if (build.kind !== 'built') {
    throw new Error(`${example.title} did not build.`);
  }
  expect(build.main).toBeDefined();
  expect(example.hosts.filter((address) => !isHeld(address))).toEqual([]);
  const implemented = await Promise.all(example.hosts.filter(isHeld).map((host) => hosts[host]()));
  const keys = implemented.flatMap((module) => Object.keys(module.default));
  expect(keys.toSorted()).toEqual(build.interface.externs.map(({ key }) => key).toSorted());

  // The run: the clock is the session's, so an example's hours pass as play jumps them.
  const { startMain, until, ended, close } = sessionTest(
    { ...build, hosts: example.hosts.map((address) => rootHost(address, address)) },
    {
      runners: () =>
        pairedRunner((address) => (isHeld(address) ? hosts[address]() : platformImport(address))),
    },
  );
  whenTestDone(close);
  await until('the build to be taken', ({ build: shown }) => shown?.taken !== undefined);
  await startMain();
  const { starts } = await ended();
  expect(starts.get('main')).toMatchObject({ state: 'finished', result: results[example.id] });
});
