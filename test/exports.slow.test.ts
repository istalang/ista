/**
 * What the package exports to hosts (spec §17.3): every subpath in package.json's `exports` ships both
 * its JavaScript and its declarations, and the JavaScript has every value its declarations name,
 * so a host compiling against the declarations finds them at run time. A subpath may declare types
 * alone (`./binding`, what `createRuntime` takes), which a host imports only to name them.
 *
 * - An entry naming units of several modules is a barrel (`./compiler`), whose declarations name
 *   each value by re-exporting it, so those names are read too: a barrel naming a value its
 *   JavaScript lacks fails as a declared one does.
 * - A tool embedding the toolchain has the exports and nothing else, so one test builds a program
 *   from a workspace's text through them alone, and holds it to what the sources build.
 */

import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { packageManifest, packageRoot } from '../scripts/package-exports.ts';
import { builtModule } from '../src/codegen/build/built-module.ts';
import { compileProgram } from '../src/compiler/compile.ts';
import { projectModuleId } from '../src/compiler/program/module-ids.ts';
import { testSideRunner } from '../src/runtime/host/side-program.test-kit.ts';
import { programOverStd } from '../src/stdlib/std-program.ts';

const manifest = packageManifest();
const declaredValue = /^export declare (?:function|class|const) (?<name>\w+)/gmu;
const declaredType = /^export (?:interface|type) \w+/mu;
/** A barrel's line: `export { a, type B, c as d } from '…'`, or `export type { … } from '…'`. */
const reExported = /^export (?<typesOnly>type )?\{(?<names>[^}]*)\} from /gmu;
/** One name of such a line, `type B` or `c as d`: whether it is a type, and the name an importer writes. */
const reExportedName = /^(?<type>type )?(?:.* as )?(?<name>\w+)$/u;

/** What a barrel's declarations re-export: each name as an importer writes it, and whether it is a type. */
function reExportsOf(declared: string): readonly { name: string; isType: boolean }[] {
  return [...declared.matchAll(reExported)].flatMap(({ groups }) =>
    (groups?.names ?? '')
      .split(',')
      .map((each) => each.trim())
      .filter((each) => each !== '')
      .flatMap((each) => {
        const named = reExportedName.exec(each)?.groups;
        return named?.name === undefined
          ? []
          : [{ name: named.name, isType: (groups?.typesOnly ?? named.type) !== undefined }];
      }),
  );
}

/** The built module of the export `subpath`, as a tool importing the package by name gets it. */
function exported<Module>(subpath: string): Promise<Module> {
  const found = manifest.exports[subpath];
  if (found === undefined) {
    throw new Error(`package.json exports no ${subpath}.`);
  }
  return import(new URL(found.default, packageRoot).href) as Promise<Module>;
}

describe('the package exports', () => {
  it.each(Object.entries(manifest.exports))(
    '%s ships its JavaScript and declarations, with every value declared',
    async (_subpath, { types, default: javascript }) => {
      const declarations = new URL(types, packageRoot);
      const code = new URL(javascript, packageRoot);
      expect(existsSync(declarations)).toBe(true);
      expect(existsSync(code)).toBe(true);
      const declared = readFileSync(declarations, 'utf8');
      const reExports = reExportsOf(declared);
      const names = [
        ...[...declared.matchAll(declaredValue)].map((match) => match.groups?.name ?? ''),
        ...reExports.flatMap(({ name, isType }) => (isType ? [] : [name])),
      ];
      const declaresTypes = declaredType.test(declared) || reExports.some(({ isType }) => isType);
      expect(names.length > 0 || declaresTypes).toBe(true);
      const loaded = (await import(code.href)) as Record<string, unknown>;
      for (const name of names) {
        expect(loaded[name], name).toBeDefined();
      }
    },
  );

  it("read a barrel's re-exports: values by the name an importer writes, types apart", () => {
    const declared = [
      "export { builtModule } from '../codegen/build/built-module.ts';",
      "export { type BuildRequest, compileProgram, diagnose as diagnosed } from './compile.ts';",
      "export type { LocatedModule, Program } from './program/program.ts';",
      'export {};',
    ].join('\n');
    expect(reExportsOf(declared)).toEqual([
      { name: 'builtModule', isType: false },
      { name: 'BuildRequest', isType: true },
      { name: 'compileProgram', isType: false },
      { name: 'diagnosed', isType: false },
      { name: 'LocatedModule', isType: true },
      { name: 'Program', isType: true },
    ]);
  });

  it('build a program from a workspace through ./compiler and ./language-service alone', async () => {
    const compiler = await exported<typeof import('../src/compiler/entry.ts')>('./compiler');
    const { Workspace } =
      await exported<typeof import('../src/editor/language-service/workspace.ts')>(
        './language-service',
      );
    const { stdNatives } = await exported<typeof import('../src/stdlib/natives.ts')>('./stdlib');
    const main = compiler.projectModuleId('main');
    const text = 'const base = 40 + 1\n\nlive async fn main() -> Int: base + 1\n';
    const workspace = new Workspace((open, previous) =>
      compiler.programOverStd({
        roots: [{ id: main, label: 'main.ista', read: () => open.get(main) ?? '' }],
        sideRunner: compiler.sideProgramRunner(stdNatives),
        previous,
      }),
    );
    workspace.write(main, text);
    expect(
      [...compiler.diagnose(workspace.program).values()].flatMap((of) => of.diagnostics),
    ).toEqual([]);
    const compiled = compiler.compileProgram(workspace.program, main);
    expect(compiled.kind).toBe('compiled');
    const fromSources = compileProgram(
      programOverStd({
        roots: [{ id: projectModuleId('main'), label: 'main.ista', read: () => text }],
        sideRunner: testSideRunner,
      }),
      projectModuleId('main'),
    );
    expect(compiled.kind === 'compiled' && compiler.builtModule(compiled.definition)).toBe(
      fromSources.kind === 'compiled' && builtModule(fromSources.definition),
    );
  });
});
