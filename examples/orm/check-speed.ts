/**
 * How long a program of many tables takes to check: 60 of 15 columns, each with a query, beside a module of
 * one line, each by an `ista check` of its own. In functions the tables are checked alone, which fails past
 * five times the one line; in constants, as a program keeps them, each table and query is computed
 * too, by a program of its own (docs/spec §5.1; the modules are table-modules.ts's).
 *
 * Run by `npm run orm:check-speed` in examples/, which puts the package's `ista` on the path, as
 * the examples' other scripts find it: the toolchain's last build.
 */

import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import process from 'node:process';
import { inConstants, inFunctions } from './table-modules.ts';

/** How many times the one line the tables may take, checked alone. */
const mostLines = 5;

const project = realpathSync(mkdtempSync(join(tmpdir(), 'orm-speed-')));
const ista = (...given: readonly string[]) =>
  execFileSync('ista', given, {
    cwd: project,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
try {
  writeFileSync(
    join(project, 'package.ista'),
    `from '/std/package' import Package, Source
const package = Package:
  name: "example.com/orm/speed"
  version: "0.1.0"
  ista: "^0.1"
  license: "UNLICENSED"
  links:
    "/lib/orm": Source.Path(dir: "${relative(project, join(import.meta.dirname, 'library'))}")
`,
  );
  ista('vendor');
  /** How long the module `text` takes to check, in milliseconds, checked once before. */
  const timed = (name: string, text: string): number => {
    writeFileSync(join(project, 'module.ista'), text);
    ista('check', 'module.ista');
    const started = performance.now();
    ista('check', 'module.ista');
    const taken = Math.round(performance.now() - started);
    process.stdout.write(`${name}: ${taken} ms\n`);
    return taken;
  };
  const line = timed('one line', 'const one = 1\n');
  const checked = timed('tables and queries in functions', inFunctions);
  timed('tables and queries in constants', inConstants);
  if (checked > mostLines * line) {
    process.stdout.write(`Checked alone, they take over ${mostLines} times the one line.\n`);
    process.exitCode = 1;
  }
} finally {
  rmSync(project, { recursive: true });
}
