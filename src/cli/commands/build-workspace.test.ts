/**
 * One program, whoever assembles it: the module `ista build` writes from a project's files is,
 * byte for byte, the one built from the language service's workspace of the same texts held in
 * memory (editor/lsp/memory-workspace.test-kit.ts), with no disk. An editor's build so needs no second
 * owner of its texts, and checks them once. Nothing runs what is built, so this tier is quick.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempProject } from '../../../test/project.test-kit.ts';
import { builtModule } from '../../codegen/build/built-module.ts';
import { compileProgram } from '../../compiler/compile.ts';
import { projectModuleId } from '../../compiler/program/module-ids.ts';
import type { Workspace } from '../../editor/language-service/workspace.ts';
import { memoryWorkspace } from '../../editor/lsp/memory-workspace.test-kit.ts';
import { ista } from '../cli.test-kit.ts';

/** A project's texts, by module name: `<name>.ista` on disk, `/pkg/<name>` in a workspace. */
type Texts = Readonly<Record<string, string>>;

const shop = {
  main: [
    "from './prices' import Line, total",
    '',
    'const lines = [Line { units: 2, each: 40 }, Line { units: 1, each: 5 }]',
    '',
    'live async fn main() -> Int: total(lines)',
    '',
  ].join('\n'),
  prices: [
    'struct Line { units: Int, each: Int }',
    '',
    'fn total(lines: Array<Line>) -> Int:',
    '  let sum = 0',
    '  for line in lines:',
    '    sum = sum + line.units * line.each',
    '  sum',
    '',
  ].join('\n'),
} satisfies Texts;

const main = projectModuleId('main');

/** The module built from `workspace`'s program as it stands. */
function builtFrom(workspace: Workspace): string {
  const compiled = compileProgram(workspace.program, main);
  if (compiled.kind !== 'compiled') {
    throw new Error(`The workspace's program didn't compile: ${compiled.kind}.`);
  }
  return builtModule(compiled.definition);
}

/** What `ista build` does with the project holding `texts`: how it ran, and the module it wrote. */
async function builtByCli(texts: Texts) {
  const root = tempProject(
    Object.fromEntries(Object.entries(texts).map(([name, text]) => [`${name}.ista`, text])),
  );
  const out = join(root, 'main.mjs');
  const run = await ista(root, 'build', 'main.ista', '--out', out);
  return { run, module: run.code === 0 ? readFileSync(out, 'utf8') : undefined };
}

const clean = { code: 0, out: '', err: '' };

describe("a build of the language service's workspace", () => {
  it('is byte for byte what ista build writes of the same texts', async () => {
    const workspace = memoryWorkspace(shop);
    expect(workspace.diagnosticsOf(main)?.diagnostics).toEqual([]);
    const { run, module } = await builtByCli(shop);
    expect(run).toEqual(clean);
    expect(builtFrom(workspace)).toBe(module);
  });

  it('follows an edit of an open text, as a build of the edited file does', async () => {
    const workspace = memoryWorkspace(shop);
    const before = builtFrom(workspace);
    const prices = shop.prices.replace('sum + ', 'sum + 2 * ');
    workspace.write(projectModuleId('prices'), prices);
    const after = builtFrom(workspace);
    expect(after).not.toBe(before);
    const { run, module } = await builtByCli({ ...shop, prices });
    expect(run).toEqual(clean);
    expect(after).toBe(module);
  });
});
