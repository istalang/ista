/**
 * `ista build --standalone` writes one file that Node runs by itself, in a folder where no
 * `@istalang/ista` is installed: run directly it runs `main` as `ista run` does a live one, on the
 * host modules its manifest lists, and imported it is the program a host starts, running nothing.
 * What `ista run` refuses, it refuses in the same words, and a build that could run no `main` is
 * refused as it is built.
 */

import { spawnSync } from 'node:child_process';
import { accessSync, constants, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execPath } from 'node:process';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { tempProject as project } from '../../../test/project.test-kit.ts';
import { ista } from '../cli.test-kit.ts';

const manifest = `from '/std/package' import Package, Program

const package = Package:
  name: "example.com/acme/hello"
  version: "0.1.0"
  ista: "^0.1"
  license: "UNLICENSED"
  programs:
    "main": Program{main: "/pkg/main", hosts: ["/pkg/host/externs.mjs"]}
`;

/** The line a start refused for want of `greeting` is worded as. */
const refusedGreeting = /^ista: .*greeting/u;

/** A package whose `main` is `main`, with a host module implementing `greeting`. */
function packageOf(main: string): string {
  return project({
    'package.ista': manifest,
    'main.ista': `from '/std/log' import * as log\nextern fn greeting(name: String) -> String\n${main}\n`,
    'host/externs.mjs':
      "export default { '/pkg/main.greeting(String)': (name) => `Hello, ${name}!` };\n",
  });
}

/** What running the file `module` of `root` directly gives, with `args`. */
function run(root: string, module: string, ...args: string[]) {
  const { status, stdout, stderr } = spawnSync(join(root, module), args, { encoding: 'utf8' });
  return { code: status, out: stdout, err: stderr };
}

describe('ista build --standalone', () => {
  it('writes an executable running main with its hosts, arguments and logs', async () => {
    const root = packageOf(
      'live async fn main(names: Array<String>) -> String:\n  log.info("greeting")\n  greeting(names[0])',
    );
    expect(await ista(root, 'build', '--standalone', '--out', 'out/app.mjs')).toMatchObject({
      code: 2,
    });
    expect(await ista(root, 'build', '--standalone', '--out', 'app.mjs')).toEqual({
      code: 0,
      out: '',
      err: '',
    });
    expect(() => accessSync(join(root, 'app.mjs'), constants.X_OK)).not.toThrow();
    const ran = run(root, 'app.mjs', 'Ada');
    expect(ran).toMatchObject({ code: 0, out: '"Hello, Ada!"\n' });
    expect(ran.err).toContain('"message":"greeting"');
  });

  it('prints nothing for a main giving no value, and fails where the run panics', async () => {
    const quiet = packageOf('live async fn main(): log.info(greeting("you"))');
    await ista(quiet, 'build', '--standalone', '--release', '--out', 'app.mjs');
    expect(run(quiet, 'app.mjs')).toMatchObject({ code: 0, out: '' });
    const failing = packageOf('live async fn main() -> Int: panic("no")');
    await ista(failing, 'build', '--standalone', '--out', 'app.mjs');
    const failed = run(failing, 'app.mjs');
    expect(failed).toMatchObject({ code: 1, out: '' });
    expect(failed.err).toContain('panic: no');
  });

  it('is the program a host imports, which runs nothing by itself', async () => {
    const root = packageOf('live async fn main() -> String: greeting("you")');
    await ista(root, 'build', '--standalone', '--out', 'app.mjs');
    expect(readFileSync(join(root, 'app.mjs'), 'utf8')).not.toContain('@istalang/ista');
    const script = `const { default: program } = await import(${JSON.stringify(pathToFileURL(join(root, 'app.mjs')).href)});
const end = await program.start({ externs: { '/pkg/main.greeting(String)': () => 'mine' } });
console.log(program.starts.length, end.encoded.text);`;
    const imported = spawnSync(execPath, ['--input-type=module', '--eval', script], {
      encoding: 'utf8',
    });
    expect(imported.stdout).toBe('1 "mine"\n');
  });

  it('refuses, as ista run does, what a run of main can not take', async () => {
    const root = packageOf('live async fn main() -> String: greeting("you")');
    await ista(root, 'build', '--standalone', '--out', 'app.mjs');
    const given = run(root, 'app.mjs', 'Ada');
    expect(given).toMatchObject({ code: 1, out: '' });
    expect(given.err).toContain("'main' takes no arguments");

    writeFileSync(join(root, 'host/externs.mjs'), 'export default 1;\n');
    expect(run(root, 'app.mjs')).toEqual({
      code: 2,
      out: '',
      err: 'ista: host/externs.mjs has no default export of extern implementations.\n',
    });

    writeFileSync(join(root, 'host/externs.mjs'), 'export default {};\n');
    expect(run(root, 'app.mjs')).toMatchObject({
      code: 1,
      out: '',
      err: expect.stringMatching(refusedGreeting),
    });
  });

  it('fails where two of its hosts implement one extern', async () => {
    const root = packageOf('live async fn main() -> String: greeting("you")');
    writeFileSync(join(root, 'package.ista'), manifest.replace(']}', ', "/pkg/host/more.mjs"]}'));
    writeFileSync(
      join(root, 'host/more.mjs'),
      "export default { '/pkg/main.greeting(String)': () => 'B' };\n",
    );
    await ista(root, 'build', '--standalone', '--out', 'app.mjs');
    expect(run(root, 'app.mjs')).toEqual({
      code: 1,
      out: '',
      err: "ista: 'host/more.mjs' implements /pkg/main.greeting(String), which 'host/externs.mjs' does too.\n",
    });
  });

  it('builds none of a program whose main it could not run', async () => {
    const kept = packageOf(
      'fn render() -> String: "page"\nlive async fn main() -> String: greeting("you")',
    );
    const unkept = await ista(kept, 'build', '--standalone', '--start', 'render', '--out', 'a.mjs');
    expect(unkept).toMatchObject({ code: 1, out: '' });
    expect(unkept.err).toContain("runs 'main', which its --start options leave out");
    const none = packageOf('fn render() -> String: "page"');
    const without = await ista(none, 'build', '--standalone', '--out', 'a.mjs');
    expect(without).toMatchObject({ code: 1, out: '' });
    expect(without.err).toContain("declares no 'live async fn main()'");
    expect(existsSync(join(kept, 'a.mjs')) || existsSync(join(none, 'a.mjs'))).toBe(false);
  });
});
