/**
 * A project's playground as `ista dev` composes it (dev-playground.ts), in this process: the
 * watch, the builds, the panels and the server together, on a runner in the test's own thread.
 * What the night's test of the built executable shows whole (dev.slow.nightly.test.ts), a day's
 * run holds here: a file changed on disk reaches the page, as a build or as a panel to load again.
 */

import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempProject } from '../../../../test/project.test-kit.ts';
import { whenTestDone } from '../../../../test/teardowns.ts';
import { localAddresses, panelKey } from '../../../playground/page/local-addresses.ts';
import { pairedRunner } from '../../../playground/runner/paired-runner.test-kit.ts';
import { diskFiles, keptDiskFiles } from '../../../project/files/disk-files.ts';
import { testSideRunner } from '../../../runtime/host/side-program.test-kit.ts';
import { entryLocation } from '../../compile-entry.ts';
import { builtPage, fixtureProject, pageAt } from './dev.test-kit.ts';
import { startedPlayground } from './dev-playground.ts';

const outbox = panelKey('mail', 'outbox');
const held = panelKey('mail', 'held');

/** The fixture project's playground started over the built page in `page`, and its page. */
async function started(page = builtPage()) {
  const cwd = fixtureProject();
  const located = entryLocation({ cwd, files: diskFiles }, undefined, testSideRunner);
  if (located.kind !== 'located') {
    throw new Error(`The fixture names no program: ${located.kind}.`);
  }
  const failures: string[] = [];
  const playground = await startedPlayground({
    program: { cwd, entry: undefined, located },
    files: keptDiskFiles,
    sideRunner: testSideRunner,
    port: 0,
    runners: pairedRunner,
    page,
    tokens: join(tempProject(), 'dev'),
    failed: (message) => failures.push(message),
  });
  whenTestDone(() => playground.close());
  const rewrite = (file: string, change: (text: string) => string) =>
    writeFileSync(join(cwd, file), change(readFileSync(join(cwd, file), 'utf8')));
  const fetched = async (address: string) => {
    const response = await fetch(new URL(address, playground.address));
    return { status: response.status, text: await response.text() };
  };
  return { playground, page: pageAt(playground.address), rewrite, fetched, failures };
}

describe("a project's playground", () => {
  it('offers the build of a source file edited on disk, naming the file that changed', async () => {
    const { page, rewrite, failures } = await started();
    const first = await page.until('the first build', ({ build }) => build?.taken !== undefined);
    const main = first.build?.taken?.main ?? '';
    const begun = await page.view.send({ kind: 'start', function: main, arguments: '[]' });
    expect(begun).toMatchObject({ kind: 'done' });
    await page.until('the run to end', ({ run }) => run?.life === 'ended');

    rewrite('main.ista', (text) => text.replace('id + sent()', 'id + sent() + 40'));
    const offered = await page.until(
      'the edited build',
      ({ build }) => build?.offered !== undefined,
    );
    expect(offered.build?.offered).toMatchObject({
      number: 2,
      files: [
        { path: 'main.ista', module: '/pkg/main', changed: true },
        { path: 'package.ista', changed: false },
      ],
    });
    expect(offered.build?.taken?.number).toBe(1);
    expect(failures).toEqual([]);
  });

  it('tells the page of a panel whose file was edited, that panel alone, and bundles it again', async () => {
    const { page, rewrite, fetched, failures } = await started();
    await page.until('the stand-in', ({ standIns }) => standIns.has('mail'));
    expect((await fetched(localAddresses.panel(outbox, 0))).text).toContain('Leave the next to me');
    const other = await fetched(localAddresses.panel(held, 0));
    expect(other.status).toBe(200);

    rewrite('host/outbox-panel.ts', (text) =>
      text.replace('Leave the next to me', 'Hold the next'),
    );
    const changed = await page.until('the panel told changed', ({ panels }) => panels.size > 0);
    expect([...changed.panels]).toEqual([[outbox, 1]]);
    expect((await fetched(localAddresses.panel(outbox, 1))).text).toContain('Hold the next');
    expect((await fetched(localAddresses.panel(held, 1))).text).toBe(other.text);
    // A panel's file is no source of the program: no build was made of its edit.
    expect(page.view.get().build?.offered).toBeUndefined();
    expect(failures).toEqual([]);
  });

  // contracts.md §6: "`PageOutputs` gains `styles` … absent, P2b compiles `@import "tailwindcss"` alone."
  it("serves the one stylesheet over Tailwind alone where the page's build wrote no styles.css", async () => {
    const folder = builtPage();
    rmSync(join(folder, 'styles.css'));
    const { page, fetched } = await started(folder);
    await page.until('the first build', ({ build }) => build?.taken !== undefined);
    const sheet = await fetched(localAddresses.stylesheet(0));
    expect(sheet.status).toBe(200);
    expect(sheet.text).toContain('.hidden');
  });
});
