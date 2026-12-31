/**
 * The language server off Node: a project held in memory (project/files/memory-files.ts) is served
 * as one on disk is, and what serves it imports no Node built-in but those every browser bundle of
 * the toolchain has shimmed already, so a page runs the very server `ista lsp` runs.
 *
 * "As one on disk is" is held on a project with dependencies: its manifest, lock and vendored
 * copies read from memory give the program, the diagnostics and the documents the same files give
 * on disk, so a page's example may link packages.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { DefinitionRequest } from 'vscode-languageserver/node';
import { whenFileDone } from '../../../test/teardowns.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { diagnose } from '../../compiler/compile.ts';
import { bundledForBrowser, shimmedBuiltins } from '../../live/browser-bundle.test-kit.ts';
import { keptDiskFiles } from '../../project/files/disk-files.ts';
import { memoryFiles } from '../../project/files/memory-files.ts';
import type { PackageReading } from '../../project/packages/manifests.ts';
import { app, dependencies, project } from '../../project/packages/packages.test-kit.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import { projectDocuments } from './locations.ts';
import { projectProgramLoader } from './project-loader.ts';
import { servedProjects } from './served-projects.ts';
import { startedClient } from './server.test-kit.ts';

const root = '/play';
const main = 'file:///play/main.ista';

const texts = new Map([
  [`${root}/main.ista`, ''],
  [`${root}/numbers.ista`, 'fn double(n: Int) -> Int: n * 2\n'],
  // A hidden folder's and a dependency's files are no sources of the project, as on disk.
  [`${root}/.cache/broken.ista`, 'fn ('],
  [`${root}/node_modules/dep/broken.ista`, 'fn ('],
]);

const mainText = "from './numbers' import double\nfn main() -> Int: double(21)\n";

it('serves a project held in memory: its diagnostics, and a definition in another of its files', async () => {
  const reading = { files: memoryFiles(texts), sideRunner: testSideRunner };
  const { client, stop } = await startedClient(root, {}, reading);
  whenFileDone(stop);
  const broken = client.nextDiagnostics(main);
  await client.open(main, mainText.replace('double(21)', 'double("no")'));
  expect(await broken).not.toEqual([]);
  const mended = client.nextDiagnostics(main);
  await client.change(main, mainText);
  expect(await mended).toEqual([]);
  const found = await client.connection.sendRequest(DefinitionRequest.type, {
    textDocument: { uri: main },
    position: { line: 1, character: 19 },
  });
  expect(found).toMatchObject([{ uri: 'file:///play/numbers.ista' }]);
});

/** Every file under `folder` on disk, by absolute path, with its text. */
function textsUnder(folder: string): Map<string, string> {
  const found = readdirSync(folder, { recursive: true, withFileTypes: true });
  return new Map(
    found
      .filter((each) => each.isFile())
      .map((each) => join(each.parentPath, each.name))
      .map((file) => [file, readFileSync(file, 'utf8')]),
  );
}

/** What an editor is shown of the project at `at`, read through `reading`. */
function shownOf(at: string, reading: PackageReading) {
  const { program } = projectProgramLoader(at, reading)(new Map(), undefined);
  const documents = projectDocuments(at, () => new Map(), reading);
  const modules = [...program.modules.keys()].filter((module) => !module.startsWith('/std/'));
  return {
    modules,
    uris: modules.map((module) => documents.uriOf(module)),
    readBack: modules.map((module) => documents.moduleOf(documents.uriOf(module))),
    diagnostics: [...diagnose(program)].flatMap(([module, { diagnostics }]) =>
      diagnostics.map(({ code, message }) => [module, code, message]),
    ),
  };
}

const linking =
  "from '/lib/d/api' import made\nfrom '/lib/forms/form' import Form\nfn title(f: Form) -> String: f.title\n";

it.each([
  ['whole', linking, dependencies, []],
  // Its `forms` copies are vendored and not locked: the manifest's diagnostics, from memory too,
  // and the two imports that then lead nowhere.
  [
    'stale in its lock',
    linking,
    dependencies.slice(0, 2),
    ['/pkg/main', '/pkg/main', '/pkg/package', '/pkg/package'],
  ],
  [
    'broken in its code',
    `${linking}fn wrong() -> Int: title(made())\n`,
    dependencies,
    ['/pkg/main'],
  ],
] as const)(
  'shows a project with dependencies, %s, as the same files on disk show it',
  (_, text, locked, reported) => {
    const linked = project(app(text), dependencies, locked);
    const memory = shownOf(linked, {
      files: memoryFiles(textsUnder(linked)),
      sideRunner: testSideRunner,
    });
    const disk = shownOf(linked, { files: keptDiskFiles, sideRunner: testSideRunner });
    expect(memory).toEqual(disk);
    expect(memory.diagnostics.map(([module]) => module)).toEqual(reported);
    expect(memory.uris.some((uri) => uri.includes('/vendor/'))).toBe(locked === dependencies);
  },
);

it("gives a vendored copy's file to the project that links it, in memory as on disk", () => {
  const linked = project(app(linking), dependencies);
  const held = textsUnder(linked);
  const vendored = [...held.keys()].find((file) => file.endsWith('/api.ista'));
  const uri = `file://${vendored}`;
  const projects = servedProjects(linked, { files: memoryFiles(held), sideRunner: testSideRunner });
  expect(projects.of(uri)).toBe(projects.of(`file://${linked}/main.ista`));
  expect(projects.of(uri).documents.moduleOf(uri)).toBe('/lib/d/api');
});

/** What a page serving the language imports: the package's entry for it. */
const entry = fileURLToPath(new URL('language-server.ts', import.meta.url));

it('imports no Node built-in but those avsc requires', { timeout: longTestTimeout }, async () => {
  expect((await bundledForBrowser(entry)).nodeBuiltins).toEqual(shimmedBuiltins);
});
