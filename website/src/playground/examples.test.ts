/**
 * The playground's examples (examples.ts): each one's program builds as the page's session builds
 * it, clean, and every external call it declares is implemented by the host modules it lists, so
 * no example opens on an error or refuses its start.
 */

import { sideProgramRunner } from '@istalang/ista/compiler';
import { memoryFiles, servedProjects } from '@istalang/ista/language-server';
import { builtFromWorkspace } from '@istalang/ista/playground';
import { stdNatives } from '@istalang/ista/stdlib';
import { expect, it } from 'vitest';
import { examples, hostAddress } from './examples.ts';

const hosts: Readonly<Record<string, () => Promise<{ readonly default: object }>>> = {
  [hostAddress.shop]: () => import('./hosts/shop.ts'),
  [hostAddress.releases]: () => import('./hosts/releases.ts'),
};

it.each(examples)('builds “$title” clean, its external calls all implemented', async (example) => {
  const sideRunner = sideProgramRunner(stdNatives);
  const files = memoryFiles(new Map([['/play/main.ista', example.text]]));
  const document = 'file:///play/main.ista';
  const { workspace, documents } = servedProjects('/play', { files, sideRunner }).of(document);
  const built = builtFromWorkspace(workspace, documents.moduleOf(document), sideRunner);
  expect(built.diagnostics).toEqual([]);
  if (built.kind !== 'built') {
    throw new Error(`${example.title} did not build.`);
  }
  expect(built.main).toBeDefined();
  const implemented = await Promise.all(
    example.hosts.map(async (host) => (await hosts[host]?.())?.default),
  );
  const keys = implemented.flatMap((each) => Object.keys(each ?? {}));
  expect(keys.toSorted()).toEqual(built.interface.externs.map(({ key }) => key).toSorted());
});
