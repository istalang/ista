/**
 * Manifests and the lockfile are ordinary modules (§13.2), as `ista` users meet them: a package
 * whose own manifest, dependency's manifest and lockfile all compute through calls goes through
 * `check` and `run` and the commands that compile nothing (`vendor`, `remove`, `verify`, `fmt`),
 * and a run that is refused, or that keeps ever more, priced by fuel or not, stops them with an
 * error at the manifest reaching it.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempProject } from '../../../test/project.test-kit.ts';
import { heapOverrunMessage } from '../../foundation/language/failure-messages.ts';
import { ista } from '../cli.test-kit.ts';

/** A manifest whose name `name()` gives, `head` declaring it, with `extra` lines after its fields. */
const manifest = (head: readonly string[], ...extra: readonly string[]) =>
  [
    "from '/std/package' import Package, Program, Source",
    ...head,
    '',
    'const package = Package:',
    '  name: name()',
    '  version: "1.0.0"',
    '  ista: "*"',
    '  license: "MIT"',
    ...extra,
    '',
  ].join('\n');

const lowered = (name: string) => [
  '',
  `fn name() -> String: "GitHub.com/Acme/${name}".toLowerCase()`,
];

const clocked = [
  "from '/std/time' import * as time",
  '',
  'fn name() -> String: String(time.now().value)',
];

/** A name that never comes: an array kept twice as long each turn. */
const hoarding = [
  '',
  'fn name() -> String:',
  '  let parts = ["github.com/acme/dep"]',
  '  while true:',
  '    parts = [...parts, ...parts]',
  '  parts[0]',
];

/** A name that never comes: Ints of 125 KB kept, each for the one unit of fuel an operation costs. */
const hoardingInts = [
  '',
  'fn name() -> String:',
  '  let big = 2',
  '  for _ in 0..20: big = big * big',
  '  let all: Array<Int> = []',
  '  while true:',
  '    all.push(big + all.length())',
  '  ""',
];

/** A package naming its one program, and linking `dep/`, each manifest computing. */
const computed = () =>
  tempProject({
    'package.ista': manifest(
      [...lowered('App'), '', 'fn entry() -> String: "/pkg/tool"'],
      '  programs:',
      '    "tool": Program{main: entry()}',
      '  links:',
      '    "/lib/dep": Source.Path("./dep")',
    ),
    'tool.ista': 'live async fn main() -> Int: 7\n',
    'dep/package.ista': manifest(lowered('Dep')),
  });

/** Rewrites the file at `path` under `root`, `from` become `to`. */
function rewrite(root: string, path: string, from: string, to: string): void {
  const text = readFileSync(join(root, path), 'utf8');
  writeFileSync(join(root, path), text.replace(from, to));
}

/** `computed`, vendored: its lock written. */
async function vendored(): Promise<string> {
  const root = computed();
  const { code, err } = await ista(root, 'vendor');
  if (code !== 0) {
    throw new Error(`\`ista vendor\` failed: ${err}`);
  }
  return root;
}

describe('a package whose manifests compute through calls', () => {
  it('is vendored, locked under what the calls gave, checked, verified and run', async () => {
    const root = await vendored();
    expect(readFileSync(join(root, 'package-lock.ista'), 'utf8')).toContain(
      'name: "github.com/acme/dep"',
    );
    expect(await ista(root, 'check')).toEqual({ code: 0, out: '', err: '' });
    expect(await ista(root, 'verify')).toMatchObject({ code: 0, err: '' });
    expect(await ista(root, 'run', 'tool')).toMatchObject({ code: 0, out: '7\n' });
  });

  it('is formatted, and unlinked by an edit that leaves its calls as written', async () => {
    const root = await vendored();
    expect(await ista(root, 'fmt', '--check')).toEqual({ code: 0, out: '', err: '' });
    expect(await ista(root, 'remove', '/lib/dep')).toMatchObject({ code: 0, err: '' });
    const written = readFileSync(join(root, 'package.ista'), 'utf8');
    expect(written).toContain('name: name()');
    expect(written).not.toContain('/lib/dep');
  });

  it('reads a lockfile whose constant calls a function', async () => {
    const root = await vendored();
    expect(readFileSync(join(root, 'package-lock.ista'), 'utf8')).toContain('const lock');
    rewrite(root, 'package-lock.ista', 'name: "github.com/acme/dep"', 'name: locked()');
    rewrite(
      root,
      'package-lock.ista',
      'const lock',
      'fn locked() -> String: "github.com/acme/dep"\n\nconst lock',
    );
    expect(await ista(root, 'check')).toEqual({ code: 0, out: '', err: '' });
    expect(await ista(root, 'verify')).toMatchObject({ code: 0, err: '' });
  });

  it("reports a dependency's manifest reaching the clock at the root's link to it", async () => {
    const root = await vendored();
    writeFileSync(join(root, 'dep/package.ista'), manifest(clocked));
    const check = await ista(root, 'check');
    expect(check.code).toBe(1);
    expect(check.out).toContain("error 6026: The manifest of /lib/dep: A constant's call can't");
    const vendor = await ista(root, 'vendor');
    expect(vendor.code).toBe(1);
    expect(vendor.out + vendor.err).toContain('error 5971');
  });

  it("reports a dependency's manifest keeping ever more as out of fuel, never a crash", async () => {
    const root = await vendored();
    writeFileSync(join(root, 'dep/package.ista'), manifest(hoarding));
    const check = await ista(root, 'check');
    expect(check.code).toBe(1);
    expect(check.out).toContain('error 6026: The manifest of /lib/dep: This call stopped');
    const vendor = await ista(root, 'vendor');
    expect(vendor.code).toBe(1);
    expect(vendor.out + vendor.err).toContain('error 5972');
    expect(vendor.err).toContain('/lib/dep: the folder dep holds no valid package.ista');
  });

  it("reports a dependency's manifest keeping what fuel doesn't price by the heap it grew", async () => {
    const root = await vendored();
    writeFileSync(join(root, 'dep/package.ista'), manifest(hoardingInts));
    const check = await ista(root, 'check');
    expect(check.code).toBe(1);
    expect(check.out).toContain('error 6026: The manifest of /lib/dep: This call panicked');
    expect(check.out).toContain(heapOverrunMessage);
    const vendor = await ista(root, 'vendor');
    expect(vendor.code).toBe(1);
    expect(vendor.err).toContain('error 5970');
  });

  it.each(['check', 'run', 'vendor'])(
    'stops `ista %s` where its own manifest reaches the clock',
    async (command) => {
      const root = await vendored();
      writeFileSync(
        join(root, 'package.ista'),
        manifest(clocked, '  links:', '    "/lib/dep": Source.Path("./dep")'),
      );
      const run = await ista(root, command);
      expect(run.code).toBe(1);
      expect(run.out + run.err).toContain('error 5971');
    },
  );
});
