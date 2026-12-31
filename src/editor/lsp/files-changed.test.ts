/**
 * Files changed under a running server, outside the editor (language-service/workspace.ts
 * `refresh`): the server is told nothing of which, at most that some did, as a client's file
 * watch says it; what a program read and no longer stands is the program's own to find. On disk,
 * and over a memory, where two projects at one root share nothing.
 */

import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { settledProject, settledUnder } from '../../../test/project.test-kit.ts';
import { whenTestDone } from '../../../test/teardowns.ts';
import { diagnose } from '../../compiler/compile.ts';
import { memoryFiles } from '../../project/files/memory-files.ts';
import { shopLinkingKit } from '../../project/packages/packages.test-kit.ts';
import type { ProjectFiles } from '../../project/project-files.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import { servedProjects } from './served-projects.ts';
import { connectedClient, startedClient } from './server.test-kit.ts';

/** A program of the shop calling a function of its kit's module `module`. */
const calling = (module: string, name: string) =>
  `from '/lib/kit/${module}' import ${name}\nfn main() -> Int: ${name}(1)\n`;

const tripled = 'fn tripled(count: Int) -> Int: count * 3\n';

/** A client of the project at `root`, long settled on disk, its `main.ista` open as it is there. */
async function openedOnDisk(root: string, main: string) {
  const uri = pathToFileURL(join(root, 'main.ista')).href;
  const client = await connectedClient(root);
  const publishing = client.nextDiagnostics(uri);
  await client.open(uri, main);
  return { client, uri, diagnostics: await publishing };
}

describe('a file changed outside the editor', () => {
  it("shows in an open document's diagnostics once the client says files changed, not which", async () => {
    const main = "from '/pkg/lib' import one\nfn main() -> Int: one()\n";
    const root = settledProject({ 'main.ista': main, 'lib.ista': 'fn one() -> Int: 1\n' });
    const { client, uri, diagnostics } = await openedOnDisk(root, main);
    expect(diagnostics).toEqual([]);
    settledUnder(root, 'lib.ista', 'fn one() -> String: "1"\n');
    const publishing = client.nextDiagnostics(uri);
    await client.filesChanged();
    expect((await publishing).map(({ message }) => message)).toEqual([
      'Expected Int, found String.',
    ]);
  });

  it('is found by the next edit where it is a module added to a linked library', async () => {
    const root = settledProject(shopLinkingKit(calling('api', 'doubled')));
    const { client, uri, diagnostics } = await openedOnDisk(
      join(root, 'shop'),
      calling('api', 'doubled'),
    );
    expect(diagnostics).toEqual([]);
    settledUnder(root, 'kit/jobs.ista', tripled);
    const publishing = client.nextDiagnostics(uri);
    await client.change(uri, calling('jobs', 'tripled'));
    expect(await publishing).toEqual([]);
  });
});

describe("a file added to a linked library and opened before the project's next pass", () => {
  it("goes on being the document its edits are of once that pass finds it is the library's", async () => {
    const root = settledProject(shopLinkingKit(calling('api', 'doubled')));
    const { client, uri } = await openedOnDisk(join(root, 'shop'), calling('api', 'doubled'));
    const jobs = pathToFileURL(settledUnder(root, 'kit/jobs.ista', tripled)).href;
    const opened = client.nextDiagnostics(jobs);
    await client.open(jobs, tripled);
    expect(await opened).toEqual([]);
    // This pass reads the library's list of files anew, `jobs` now among them.
    const passed = client.nextDiagnostics(uri);
    await client.change(uri, calling('jobs', 'tripled'));
    expect(await passed).toEqual([]);
    /** What the next pass says of `jobs`, or that none did. */
    const said = client
      .nextDiagnostics(jobs)
      .then((diagnostics) => diagnostics.map(({ message }) => message));
    await client.change(jobs, 'fn tripled(count: Int) -> Int: "three"\n');
    const silence = new Promise<string>((passing) => {
      setTimeout(passing, 2000, 'the edit was dropped: nothing was published');
    });
    expect(await Promise.race([said, silence])).toEqual(['Expected Int, found String.']);
  });
});

describe("an open library file, while its linking package's manifest doesn't read", () => {
  it('keeps its edits, which show once the manifest is mended', async () => {
    const files = shopLinkingKit(calling('api', 'doubled'));
    const root = settledProject(files);
    const shopManifest = readFileSync(join(root, 'shop/package.ista'), 'utf8');
    const doubledText = readFileSync(join(root, 'kit/api.ista'), 'utf8');
    const { client } = await openedOnDisk(join(root, 'shop'), calling('api', 'doubled'));
    const manifestUri = pathToFileURL(join(root, 'shop/package.ista')).href;
    const api = pathToFileURL(join(root, 'kit/api.ista')).href;
    const opened = client.nextDiagnostics(api);
    await client.open(manifestUri, shopManifest);
    await client.open(api, doubledText);
    expect(await opened).toEqual([]);
    const broken = client.nextDiagnostics(manifestUri);
    await client.change(manifestUri, 'const package = \n');
    expect(await broken).not.toEqual([]);
    const edited = client.nextDiagnostics(api);
    await client.change(api, 'fn doubled(count: Int) -> Int: "two"\n');
    await edited;
    const mended = client.nextDiagnostics(api);
    await client.change(manifestUri, shopManifest);
    expect((await mended).map(({ message }) => message)).toEqual(['Expected Int, found String.']);
  });
});

describe('a file deleted outside the editor', () => {
  it('is missing to its importer once the client says files changed', async () => {
    const root = settledProject(shopLinkingKit(calling('api', 'doubled')));
    const { client, uri } = await openedOnDisk(join(root, 'shop'), calling('api', 'doubled'));
    rmSync(join(root, 'kit/api.ista'));
    const publishing = client.nextDiagnostics(uri);
    await client.filesChanged();
    expect((await publishing).map(({ message }) => message)).toEqual([
      "No module is named '/lib/kit/api'.",
    ]);
  });
});

describe('files that refuse to say whether they stand', () => {
  it('have their pass logged, the server going on with the next', async () => {
    const held = memoryFiles(new Map([['/held/main.ista', 'fn main() -> Int: 1\n']]));
    const refusing = new Set<'now'>();
    const files: ProjectFiles = {
      ...held,
      readings: () => {
        const read = held.readings();
        const isCurrent = () => {
          if (refusing.has('now')) {
            throw new Error('EACCES: the files refuse');
          }
          return read.isCurrent();
        };
        return { ...read, isCurrent };
      },
    };
    const reading = { files, sideRunner: testSideRunner };
    const { client, stop } = await startedClient('/held', {}, reading);
    whenTestDone(stop);
    const uri = 'file:///held/main.ista';
    const opened = client.nextDiagnostics(uri);
    await client.open(uri, 'fn main() -> Int: 1\n');
    expect(await opened).toEqual([]);
    refusing.add('now');
    const refused = client.nextDiagnostics(uri);
    await client.filesChanged();
    await expect(refused).rejects.toThrow('the files refuse');
    refusing.clear();
    const next = client.nextDiagnostics(uri);
    await client.change(uri, 'fn main() -> Int: "one"\n');
    expect((await next).map(({ message }) => message)).toEqual(['Expected Int, found String.']);
  });
});

describe('a project held in memory', () => {
  /** The shop and its kit as texts by absolute path, and the shop's program as its server has it. */
  function shopInMemory(main: string) {
    const texts = new Map(
      Object.entries(shopLinkingKit(main)).map(([path, text]) => [`/held/${path}`, text]),
    );
    const reading = { files: memoryFiles(texts), sideRunner: testSideRunner };
    const { workspace } = servedProjects('/held/shop', reading).of('file:///held/shop/main.ista');
    const messages = () => {
      workspace.refresh();
      return [...diagnose(workspace.program).values()].flatMap(({ diagnostics }) =>
        diagnostics.map(({ message }) => message),
      );
    };
    return { texts, messages };
  }

  it('finds a module added to a library it links, and a text set anew, at the next pass', () => {
    const { texts, messages } = shopInMemory(calling('jobs', 'tripled'));
    expect(messages()).toEqual(["No module is named '/lib/kit/jobs'."]);
    texts.set('/held/kit/jobs.ista', tripled);
    expect(messages()).toEqual([]);
    texts.set('/held/kit/jobs.ista', 'fn tripled(count: Int) -> String: "3"\n');
    expect(messages()).toEqual(['Expected Int, found String.']);
  });

  it("shares no library's list of files with another project at its root", () => {
    const first = shopInMemory(calling('api', 'doubled'));
    expect(first.messages()).toEqual([]);
    const second = shopInMemory(calling('jobs', 'tripled'));
    second.texts.set('/held/kit/jobs.ista', tripled);
    expect(second.messages()).toEqual([]);
    expect(first.messages()).toEqual([]);
  });
});
