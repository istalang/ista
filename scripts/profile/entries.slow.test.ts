/**
 * Every `profile*` script of package.json that runs a script of this folder links: each import it
 * makes, through the test kits too, names an export the build holds (from-dist.ts loads the build,
 * which drops what only tests use, so a kit reaching such an export failed the script at load with
 * nothing saying so until someone profiled).
 *
 * Linking is all that runs: a module that throws is imported first, and a module's imports are
 * linked, every export checked, before any of them is evaluated.
 */

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, it } from 'vitest';
import { distRoot } from '../../test/built-modules.test-kit.ts';
import { longTestTimeout } from '../../test/timeouts.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const linked = 'Every import linked.';
const entry = /^scripts\/profile\/[\w-]+\.ts$/u;

/** The `node` commands of the `profile*` scripts running a script of this folder: flags, then it. */
const commands = Object.entries(
  (JSON.parse(readFileSync(`${root}package.json`, 'utf8')) as { scripts: Record<string, string> })
    .scripts,
).flatMap(([name, script]) => {
  const [node, ...words] = script.split(' && ').at(-1)?.split(' ') ?? [];
  const file = words.at(-1) ?? '';
  return name.startsWith('profile') && node === 'node' && entry.test(file)
    ? [{ name, flags: words.slice(0, -1), file }]
    : [];
});

it('finds the scripts', () => {
  expect(commands.map(({ name }) => name)).toContain('profile:check');
});

it.each(commands)('$name links', { timeout: longTestTimeout }, ({ flags, file }) => {
  // The scripts that load the build need one (built-modules.test-kit.ts).
  distRoot();
  const stopping = `data:text/javascript,throw new Error(${JSON.stringify(linked)})`;
  const run = spawnSync(
    process.execPath,
    [
      ...flags,
      '--input-type=module',
      '--eval',
      `import ${JSON.stringify(stopping)}; import ${JSON.stringify(pathToFileURL(`${root}${file}`).href)};`,
    ],
    { cwd: root, encoding: 'utf8', timeout: longTestTimeout },
  );
  expect(run.stderr).toContain(linked);
});
