/**
 * The packages `ista init` writes run as their own commands run them. The `ista` starter's build
 * is one file that runs by itself, where nothing is installed. The `node` starter's `host.ts`
 * starts its build with `externs.ts`'s functions, the runtime library reached by the package's
 * name, as in a folder that installed it.
 */

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execPath } from 'node:process';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { distRoot } from '../../../test/built-modules.test-kit.ts';
import { tempProject as project } from '../../../test/project.test-kit.ts';
import { ista } from '../cli.test-kit.ts';

// Inside the package, so the build imports `@istalang/ista/live` as an installed package's would.
const root = mkdtempSync(fileURLToPath(new URL('init-', distRoot())));
afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('the package ista init writes', () => {
  it("builds, as the ista starter's Makefile does, to a file that runs by itself", async () => {
    const alone = project({});
    await ista(alone, 'init', 'ista');
    expect(await ista(alone, 'build', '--standalone', '--out', 'main.mjs')).toMatchObject({
      code: 0,
    });
    const run = spawnSync(join(alone, 'main.mjs'), { encoding: 'utf8' });
    expect(run.status).toBe(0);
    expect(run.stderr).toContain('"message":"Hello, world!"');
  });

  it('builds, as the node starter does, to a module its host starts with its externs', async () => {
    expect((await ista(root, 'init', 'node', '--no-install')).code).toBe(0);
    expect(await ista(root, 'build', '--out', 'main.mjs')).toEqual({ code: 0, out: '', err: '' });
    const run = spawnSync(execPath, ['host.ts'], { cwd: root, encoding: 'utf8' });
    expect({ code: run.status, out: run.stdout }).toEqual({
      code: 0,
      out: 'info: Hello, world!\n',
    });
  });
});
