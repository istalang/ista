/**
 * The playground's examples (examples.ts): each one's program builds as the page builds it,
 * clean, and every external call it declares is implemented by the host modules it lists, so no
 * example opens on an error or refuses its start.
 */

import { pageProgram } from 'ista-playground/web/page-program';
import { expect, it } from 'vitest';
import { examples } from './examples.ts';
import { hosts } from './hosts.ts';

const isHeld = (address: string): address is keyof typeof hosts => Object.hasOwn(hosts, address);

it.each(examples)('builds “$title” clean, its external calls all implemented', async (example) => {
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
});
