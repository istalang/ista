/**
 * A playground's build (workspace-build.ts): a workspace's program as a runner loads it and a
 * page reads it, or its diagnostics, each at its line.
 */

import { describe, expect, it } from 'vitest';
import { projectModuleId } from '../../compiler/program/module-ids.ts';
import { memoryWorkspace } from '../../editor/lsp/memory-workspace.test-kit.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import { fixtureProgram } from '../testing/fixture.test-kit.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { builtFromWorkspace } from './workspace-build.ts';

const main = projectModuleId('main');

const builtOf = (texts: Readonly<Record<string, string>>) =>
  builtFromWorkspace(memoryWorkspace(texts), main, testSideRunner);

describe("a playground's build", () => {
  it('gives a module that imports nothing, and the interface of every start, extern and public constant', () => {
    const build = builtOf({
      main: `${fixtureProgram}\nconst greeting = "Welcome"\nconst _hidden = 1\n`,
    });
    if (build.kind !== 'built') {
      throw new Error(JSON.stringify(build.diagnostics));
    }
    expect(build.module.startsWith('export default ')).toBe(true);
    expect(build.module).not.toContain('import ');
    expect(build.main).toBe('/pkg/main.main()');
    const described = build.interface;
    expect(described.starts.map(({ key }) => key)).toEqual([
      '/pkg/main.main()',
      '/pkg/main.reminder(String)',
      '/pkg/main.welcome(String)',
    ]);
    expect(described.externs.map(({ key, async: waits }) => [key, waits])).toEqual([
      ['/pkg/main.send(String, String)', true],
      ['/pkg/main.sent()', false],
    ]);
    expect(Object.keys(described.constants)).toEqual(['/pkg/main.greeting']);
    expect(build.diagnostics).toEqual([]);
  });

  it("lists nothing of another program its project holds, a module its entry doesn't load", () => {
    const build = builtOf({
      main: program('live async fn main() -> Int: 1'),
      // Another program of the project, with a host of its own.
      report: program('extern live fn printed(line: String)', 'live async fn main(): printed("")'),
    });
    if (build.kind !== 'built') {
      throw new Error(JSON.stringify(build.diagnostics));
    }
    expect(build.interface.starts.map(({ key }) => key)).toEqual(['/pkg/main.main()']);
    expect(build.interface.externs).toEqual([]);
  });

  it('follows an edit of an open text', () => {
    const workspace = memoryWorkspace({ main: program('live async fn main() -> Int: 1') });
    const before = builtFromWorkspace(workspace, main, testSideRunner);
    workspace.write(main, program('live async fn main() -> Int: 2'));
    const after = builtFromWorkspace(workspace, main, testSideRunner);
    expect(before.kind).toBe('built');
    expect(
      after.kind === 'built' && before.kind === 'built' && after.module !== before.module,
    ).toBe(true);
  });

  it('fails with each diagnostic at its module, line and column, one-based', () => {
    const build = builtOf({
      main: program("from './prices' import price", 'live async fn main() -> Int: price()'),
      prices: program('', 'fn price() -> Int: "forty"'),
    });
    expect(build.kind).toBe('failed');
    expect(build.diagnostics).toMatchObject([
      {
        severity: 'error',
        at: { module: '/pkg/prices', path: 'prices.ista', line: 2, column: 20, endLine: 2 },
      },
    ]);
  });
});
