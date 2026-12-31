/**
 * What the playground may import of the runtime (dependency-layers.mjs), shown by the rules
 * themselves over a source tree of a few modules: an observer's types from anywhere, the runner's
 * way to start a program from the runner, and never the run.
 */

import { fileURLToPath } from 'node:url';
import { cruise, type IConfiguration, type ICruiseResult } from 'dependency-cruiser';
import { expect, it } from 'vitest';
import { tempProject } from './project.test-kit.ts';

const root = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));

/** The rules lint holds the repository to. */
const { default: config }: { readonly default: IConfiguration } = await import(
  root('.dependency-cruiser.mjs')
);

/** The imports the rules refuse of a playground module importing each of `imported`, a runtime's. */
async function refused(module: string, imported: readonly string[]): Promise<string[]> {
  const up = '../'.repeat(module.split('/').length);
  const baseDir = tempProject({
    [`src/playground/${module}.ts`]: imported
      .map((path, at) => `import type { T as T${at} } from '${up}runtime/${path}.ts';\n`)
      .concat(`export type All = [${imported.map((_, at) => `T${at}`).join(', ')}];\n`)
      .join(''),
    ...Object.fromEntries(
      imported.map((path) => [`src/runtime/${path}.ts`, 'export type T = 1;\n']),
    ),
  });
  const { options, ...ruleSet } = config;
  const { output } = await cruise(['src'], {
    ...options,
    baseDir,
    tsConfig: { fileName: root('tsconfig.json') },
    validate: true,
    ruleSet,
  });
  return (output as ICruiseResult).summary.violations.map(({ to }) =>
    to.replace('src/runtime/', ''),
  );
}

it("refuses the run's insides to every part of the playground", async () => {
  const insides = ['run/run', 'run/executions/waits', 'natives/index', 'host/durable-world'];
  expect(new Set(await refused('runner/runner', insides))).toEqual(
    new Set(insides.map((path) => `${path}.ts`)),
  );
});

it('gives the runner what starts and drives a program, and everyone what an observer hears', async () => {
  const starting = ['program', 'host/entries/paced-run', 'host/boundary/host-natives', 'clock'];
  expect(await refused('runner/runner', [...starting, 'observer/record'])).toEqual([]);
  expect(await refused('session/run/calls', ['observer/record', 'observer/sites'])).toEqual([]);
});

it('gives a session and a page nothing of the runtime but what an observer hears', async () => {
  for (const module of ['session/session', 'page/view']) {
    // biome-ignore lint/performance/noAwaitInLoops: each is a cruise of its own.
    expect(new Set(await refused(module, ['program', 'instance-state']))).toEqual(
      new Set(['program.ts', 'instance-state.ts']),
    );
  }
});
