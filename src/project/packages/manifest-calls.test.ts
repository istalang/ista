/**
 * A manifest is an ordinary module (§13.2): a call or an operator in `package.ista` runs as any
 * constant's expression does (§5.1), whichever app reads it, and gives the value the manifest holds. What such a run
 * refuses or runs out of is an error on the file itself, never a command left hanging.
 */

import { describe, expect, it } from 'vitest';
import { tempProject } from '../../../test/project.test-kit.ts';
import { diagnoseModule } from '../../compiler/compile.ts';
import { codesIn } from '../../foundation/diagnostics/diagnostic.test-kit.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import { diskFiles } from '../files/disk-files.ts';
import { rootManifest } from '../package-root.ts';
import { declaredManifest, readManifest } from './manifests.ts';

/** A manifest whose name is `name`, with `before` declared ahead of it. */
const manifestNamed = (name: string, ...before: readonly string[]) =>
  [
    "from '/std/package' import Package",
    ...before,
    'const package = Package:',
    `  name: ${name}`,
    '  version: "1.0.0"',
    '  ista: "*"',
    '  license: "MIT"',
    '',
  ].join('\n');

/** Each way an app reads a manifest: its own value, and what resolving packages reads. */
const readings = [
  ['its own value', readManifest],
  ['what resolving packages reads', declaredManifest],
] as const;

/** The codes the manifest of a project holding `text` reports, read by `reading`. */
function codesReading(reading: (typeof readings)[number][1], text: string): readonly number[] {
  const read = reading(tempProject({ 'package.ista': text }), {
    files: diskFiles,
    sideRunner: testSideRunner,
  });
  if (read.kind !== 'invalid') {
    throw new Error(`the manifest read as ${read.kind}`);
  }
  return codesIn(diagnoseModule(read.program, rootManifest).diagnostics);
}

describe.each(readings)("a manifest's constant, read as %s", (_, reading) => {
  it.each([
    ['a function of its own', 'named()', ['fn named() -> String: "github.com/acme/app"']],
    ['a std function', '"GitHub.com/Acme/App".toLowerCase()', []],
    ['an operator', '"github.com/acme/" + "app"', []],
  ])('computed by %s holds what its run gave', (_what, name, before) => {
    const root = tempProject({ 'package.ista': manifestNamed(name, ...before) });
    const read = reading(root, { files: diskFiles, sideRunner: testSideRunner });
    expect(read.kind === 'read' && read.value.name).toBe('github.com/acme/app');
  });

  it('reaching the clock is an error at the manifest (5971)', () => {
    const text = manifestNamed(
      'stamped()',
      "from '/std/time' import * as time",
      'fn stamped() -> String: String(time.now().value)',
    );
    expect(codesReading(reading, text)).toEqual([5971]);
  });

  // Each never ends: the first by its turns alone, the second keeping twice as much each turn,
  // which spends for what it copies (§14, *Budgets*) and so stops as soon.
  it.each([
    ['spinning', ['  let turns = 0', '  while true:', '    turns = turns + 1']],
    [
      'doubling an array',
      ['  let parts = [""]', '  while true:', '    parts = [...parts, ...parts]'],
    ],
  ])('%s without end is an error at the manifest (5972)', (_what, body) => {
    const text = manifestNamed('endless()', 'fn endless() -> String:', ...body, '  ""');
    expect(codesReading(reading, text)).toEqual([5972]);
  });
});
