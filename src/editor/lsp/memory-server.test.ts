/**
 * The language server off Node: a project held in memory (project/files/memory-files.ts) is served
 * as one on disk is, and what serves it imports no Node built-in but those every browser bundle of
 * the toolchain has shimmed already, so a page runs the very server `ista lsp` runs.
 */

import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { DefinitionRequest } from 'vscode-languageserver/node';
import { whenFileDone } from '../../../test/teardowns.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { bundledForBrowser, shimmedBuiltins } from '../../live/browser-bundle.test-kit.ts';
import { memoryFiles } from '../../project/files/memory-files.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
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

/** What a page serving the language imports: the package's entry for it. */
const entry = fileURLToPath(new URL('language-server.ts', import.meta.url));

it('imports no Node built-in but those avsc requires', { timeout: longTestTimeout }, async () => {
  expect((await bundledForBrowser(entry)).nodeBuiltins).toEqual(shimmedBuiltins);
});
