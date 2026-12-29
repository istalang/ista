/**
 * `ista init` makes a directory a package (proposal 18) from one of the toolchain's templates
 * (`templates/init/`): it writes every file of the template, whichever they are, the manifest
 * checking clean and named by the Git remote when there is one, a first program that runs among
 * them; and writes nothing where one of those files is there already.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { tempProject as project } from '../../../test/project.test-kit.ts';
import { diskFiles } from '../../project/files/disk-files.ts';
import { toolchainFile } from '../../project/toolchain/toolchain-files.ts';
import { toolchainVersion } from '../../project/toolchain/toolchain-version.ts';
import { ista } from '../cli.test-kit.ts';
import { runCli } from '../cli.ts';
import { filesIn, templates as templatesThere } from './init.ts';
import { inProcessSideRunner } from './side-runs/runners.ts';

const named = /name: "(?<name>[^"]+)"/u;
const placeholder = /^example\.com\/your-name\//u;

/** The name the manifest at `root` gives its package. */
function nameIn(root: string): string | undefined {
  return named.exec(readFileSync(join(root, 'package.ista'), 'utf8'))?.groups?.name;
}

/** The line a run of the starter program logs. */
const greeted = expect.stringContaining('"message":"Hello, world!"');

const templates = templatesThere();

/** The templates whose manifest declares a program to run. */
const running = templates.filter((template) => template !== 'blank');

describe('ista init', () => {
  it('writes a package that checks clean, is formatted, and runs', async () => {
    const root = project({});
    expect(await ista(root, 'init')).toEqual({
      code: 0,
      out: 'Wrote Makefile, externs.ts, main.ista, and package.ista.\n',
      err: '',
    });
    expect(await ista(root, 'check')).toEqual({ code: 0, out: '', err: '' });
    expect((await ista(root, 'fmt', '--check')).code).toBe(0);
    expect(await ista(root, 'run')).toMatchObject({ code: 0, err: greeted });
    expect(nameIn(root)).toMatch(placeholder);
  });

  it.each(templates)('writes every file of the template %s, and no other', async (template) => {
    const root = project({});
    expect((await ista(root, 'init', template, '--no-install')).code).toBe(0);
    expect(filesIn(root)).toEqual(filesIn(toolchainFile(join('templates/init', template))));
    expect(await ista(root, 'check')).toEqual({ code: 0, out: '', err: '' });
    expect((await ista(root, 'fmt', '--check')).code).toBe(0);
  });

  it.each(running)('writes, of the template %s, a program that runs', async (template) => {
    const root = project({});
    await ista(root, 'init', template, '--no-install');
    expect(await ista(root, 'run')).toMatchObject({ code: 0, err: greeted });
  });

  it('says in its help what each template is for', async () => {
    const { out } = await ista(project({}), 'init', '--help');
    for (const template of templates) {
      expect(out).toMatch(new RegExp(`^  ${template} +\\S`, 'mu'));
    }
  });

  it.each(
    templates.flatMap((template) =>
      filesIn(toolchainFile(join('templates/init', template))).map((file) => [template, file]),
    ),
  )('of the template %s, writes nothing where %s is there already', async (template, file) => {
    const root = project({ [file]: 'kept\n' });
    expect(await ista(root, 'init', template, '--no-install')).toEqual({
      code: 2,
      out: '',
      err: `ista: ${file} is here already; nothing is written.\n`,
    });
    expect(filesIn(root)).toEqual([file]);
    expect(readFileSync(join(root, file), 'utf8')).toBe('kept\n');
  });

  it("depends, where the template is npm's, on the running toolchain's major version", async () => {
    const root = project({});
    await ista(root, 'init', 'node', '--no-install');
    const { dependencies } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    expect(dependencies).toEqual({ '@istalang/ista': `^${toolchainVersion().split('.')[0]}` });
  });

  it('asks a person at a terminal which template, until the answer names one', async () => {
    const root = project({});
    // biome-ignore lint/style/useNamingConvention: Node's name for a stream that is a terminal.
    const input = Object.assign(new PassThrough(), { isTTY: true });
    const answers = ['nope\n', '3\n'];
    let asked = 0;
    // Each answer is typed once its question is there: a line no question waits for is dropped.
    const output = new PassThrough().on('data', (text) => {
      if (String(text).includes('Which starter?')) {
        input.write(answers[asked] ?? '');
        asked += 1;
      }
    });
    const code = await runCli(['init', '--no-install'], {
      cwd: root,
      files: diskFiles,
      write: () => undefined,
      writeError: () => undefined,
      idle: new Promise(() => undefined),
      stdio: { input, output },
      localRepositories: false,
      sideRunner: inProcessSideRunner,
    });
    expect(code).toBe(0);
    expect(asked).toBe(2);
    expect(filesIn(root)).toEqual(
      filesIn(toolchainFile(join('templates/init', templates[2] ?? ''))),
    );
  });

  it('refuses a template there is none of, naming those there are', async () => {
    const run = await ista(project({}), 'init', 'nope');
    expect(run.code).toBe(2);
    expect(run.err).toContain("no template 'nope'");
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
});
