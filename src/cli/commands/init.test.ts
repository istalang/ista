/**
 * `ista init` makes a directory a package (proposal 18): it writes a manifest that checks clean,
 * named by the Git remote when there is one, and a first program that runs, and never overwrites a
 * file already there.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempProject as project } from '../../../test/project.test-kit.ts';
import { ista } from '../cli.test-kit.ts';

const named = /name: "(?<name>[^"]+)"/u;
const placeholder = /^example\.com\/your-name\//u;

/** The name the manifest at `root` gives its package. */
function nameIn(root: string): string | undefined {
  return named.exec(readFileSync(join(root, 'package.ista'), 'utf8'))?.groups?.name;
}

describe('ista init', () => {
  it('writes a package that checks clean, is formatted, and runs', async () => {
    const root = project({});
    expect(await ista(root, 'init')).toEqual({
      code: 0,
      out: 'Wrote package.ista and main.ista.\n',
      err: '',
    });
    expect(await ista(root, 'check')).toEqual({ code: 0, out: '', err: '' });
    expect((await ista(root, 'fmt', '--check')).code).toBe(0);
    expect(await ista(root, 'run')).toMatchObject({ code: 0, out: '"Hello, world!"\n' });
    expect(nameIn(root)).toMatch(placeholder);
    expect(readFileSync(join(root, 'package.ista'), 'utf8')).toContain('main: "/pkg/main"');
  });

  it('keeps a main.ista already there, and declares it as the program', async () => {
    const main = 'live async fn main() -> Int: 1\n';
    const root = project({ 'main.ista': main });
    expect(await ista(root, 'init')).toEqual({ code: 0, out: 'Wrote package.ista.\n', err: '' });
    expect(readFileSync(join(root, 'main.ista'), 'utf8')).toBe(main);
    expect(await ista(root, 'run', 'main')).toMatchObject({ code: 0, out: '1\n' });
  });

  it('names the package by the Git remote origin', async () => {
    const root = project({});
    execFileSync('git', ['init', '--quiet'], { cwd: root });
    execFileSync('git', ['remote', 'add', 'origin', 'git@github.com:acme/billing.git'], {
      cwd: root,
    });
    await ista(root, 'init');
    expect(nameIn(root)).toBe('github.com/acme/billing');
  });

  it('warns, writing it all the same, that a folder inside a package leaves that package', async () => {
    const root = project({
      'package.ista': "from '/std/package' import Package\n",
      'tools/a.ista': '',
    });
    const run = await ista(join(root, 'tools'), 'init');
    expect(run.code).toBe(0);
    expect(run.err).toBe(
      `ista: warning: this folder lay in the package at ${root}; it is a package of its own now, so that package leaves it out.\n`,
    );
    expect(nameIn(join(root, 'tools'))).toMatch(placeholder);
  });

  it('leaves a manifest already there alone', async () => {
    const root = project({ 'package.ista': 'kept\n' });
    expect((await ista(root, 'init')).code).toBe(2);
    expect(readFileSync(join(root, 'package.ista'), 'utf8')).toBe('kept\n');
    expect(existsSync(join(root, 'main.ista'))).toBe(false);
  });
});
