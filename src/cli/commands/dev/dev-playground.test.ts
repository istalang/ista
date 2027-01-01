/**
 * A project's playground as `ista dev` composes it (dev-playground.ts), in this process: the
 * watch, the builds, the panels and the server together, on a runner in the test's own thread.
 * What the night's test of the built executable shows whole (dev.slow.nightly.test.ts), a day's
 * run holds here: a file changed on disk reaches the page, as code ahead of the build, which the
 * page then asks a build of, or as a panel to load again.
 *
 * A module added to a linked library is found by the watch alone, whatever the last build read:
 * a build that fails on the import of it reads nothing of the library, and the library lies
 * outside the project's own folder, so nothing else moves to have the texts read again.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempProject } from '../../../../test/project.test-kit.ts';
import { whenTestDone } from '../../../../test/teardowns.ts';
import { longTestTimeout } from '../../../../test/timeouts.ts';
import { localAddresses, panelKey } from '../../../playground/page/local/local-addresses.ts';
import { pairedRunner } from '../../../playground/runner/paired-runner.test-kit.ts';
import { shopLinkingKit } from '../../../project/packages/packages.test-kit.ts';
import { fixtureProject } from './dev.test-kit.ts';
import { startedFixture, startedProject } from './dev-playground.test-kit.ts';

const outbox = panelKey('mail', 'outbox');
const held = panelKey('mail', 'held');

describe("a project's playground", () => {
  it('builds nothing of a source file edited on disk: the code is said ahead until Build', async () => {
    const { page, rewrite, failures } = await startedFixture();
    const first = await page.until('the first build', ({ build }) => build?.taken !== undefined);
    expect(first.build).toMatchObject({ texts: 'built', changed: [] });
    const main = first.build?.taken?.main ?? '';
    const begun = await page.view.send({ kind: 'start', function: main, arguments: '[]' });
    expect(begun).toMatchObject({ kind: 'done' });
    const ended = await page.until('the run to end', ({ run }) => run?.life === 'ended');

    rewrite('main.ista', (text) => text.replace('id + sent()', 'id + sent() + 40'));
    const ahead = await page.until('the edit to be heard', ({ build }) => build?.texts === 'ahead');
    // Nothing was built, and what the ended run left is still there.
    expect(ahead.build).toMatchObject({ taken: { number: 1 }, latest: 1, changed: ['main.ista'] });
    expect(ahead.run).toMatchObject({ life: 'ended', run: ended.run?.run });

    expect(await page.view.send({ kind: 'build' })).toMatchObject({ kind: 'done' });
    const built = await page.until('the build asked for', ({ build }) => build?.latest === 2);
    expect(built.build).toMatchObject({
      taken: {
        number: 2,
        files: expect.arrayContaining([
          { path: 'main.ista', module: '/pkg/main' },
          { path: 'std:prelude.ista', module: '/std/prelude' },
        ]),
      },
      texts: 'built',
      changed: [],
    });
    // Build runs nothing: a clean state on the new build, nothing started.
    expect(built.run).toMatchObject({ life: 'none', build: 2 });
    expect(built.starts.size).toBe(0);
    expect(failures).toEqual([]);
  });

  it('says a build is being made until it is made, and a text put back reads as built', async () => {
    const { page, rewrite, failures } = await startedFixture();
    await page.until('the first build', ({ build }) => build?.taken !== undefined);
    /** Every state of the builds the page heard, in order. */
    const heard: string[] = [];
    const said = () => {
      const { making, texts, taken } = page.view.get().build ?? {};
      const state = `${taken?.number} ${making === true ? 'making' : 'made'} ${texts}`;
      if (heard.at(-1) !== state) {
        heard.push(state);
      }
    };
    said();
    whenTestDone(page.view.subscribe(said));

    rewrite('main.ista', (text) => text.replace('id + sent()', 'id + "x"'));
    await page.until('the edit to be heard', ({ build }) => build?.texts === 'ahead');
    await page.view.send({ kind: 'build' });
    const failed = await page.until('the build asked for', ({ build }) => build?.latest === 2);
    expect(failed.build).toMatchObject({ taken: { number: 1 }, texts: 'failed' });
    expect(failed.build?.diagnostics.some(({ severity }) => severity === 'error')).toBe(true);
    expect(heard).toEqual(['1 made built', '1 made ahead', '1 making ahead', '1 made failed']);

    rewrite('main.ista', (text) => text.replace('id + "x"', 'id + sent()'));
    const back = await page.until('the text put back', ({ build }) => build?.texts === 'built');
    // The text of the build in use: nothing made, and the failed attempt's errors gone.
    expect(back.build).toMatchObject({ taken: { number: 1 }, latest: 2, changed: [] });
    expect(back.build?.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(failures).toEqual([]);
  });

  it('shows a file as the build in use read it once a failed text is put back', async () => {
    const { page, rewrite, failures } = await startedFixture();
    await page.until('the first build', ({ build }) => build?.taken !== undefined);
    const shown = () => page.view.send({ kind: 'source', file: 'main.ista' });
    const first = await shown();
    expect(first).toMatchObject({ kind: 'done' });

    rewrite('main.ista', (text) => text.replace('id + sent()', 'id + "x"'));
    await page.until('the edit to be heard', ({ build }) => build?.texts === 'ahead');
    await page.view.send({ kind: 'build' });
    await page.until('the build to fail', ({ build }) => build?.texts === 'failed');
    rewrite('main.ista', (text) => text.replace('id + "x"', 'id + sent()'));
    await page.until('the text put back', ({ build }) => build?.texts === 'built');
    // The page says the code is the build's: the code it shows is that text, not the failed one.
    expect(await shown()).toEqual(first);
    expect(failures).toEqual([]);
  });

  it('shows every file it lists and places an error in, one only a failed build read too', async () => {
    const cwd = fixtureProject();
    const { page, rewrite, failures } = await startedProject(cwd);
    await page.until('the first build', ({ build }) => build?.taken !== undefined);
    writeFileSync(join(cwd, 'more.ista'), 'const more: Int = "x"\n');
    rewrite('main.ista', (text) => `from './more' import more\n${text}`);
    await page.until('the edit to be heard', ({ build }) => build?.texts === 'ahead');
    await page.view.send({ kind: 'build' });
    const failed = await page.until('the build to fail', ({ build }) => build?.texts === 'failed');
    const listed = failed.build?.project?.files.map(({ path }) => path) ?? [];
    expect(listed).toContain('more.ista');
    expect(failed.build?.diagnostics.map(({ at }) => at?.path)).toContain('more.ista');
    expect(await page.view.send({ kind: 'source', file: 'more.ista' })).toMatchObject({
      kind: 'done',
      result: { text: 'const more: Int = "x"\n' },
    });
    expect(failures).toEqual([]);
  });

  it("shows a file a build failed on as that attempt read it: the error's line is the line in error", async () => {
    const { page, rewrite, failures } = await startedFixture();
    await page.until('the first build', ({ build }) => build?.taken !== undefined);
    rewrite(
      'main.ista',
      (text) => `# One.\n# Two.\n# Three.\n${text.replace('id + sent()', 'id + "x"')}`,
    );
    await page.until('the edit to be heard', ({ build }) => build?.texts === 'ahead');
    await page.view.send({ kind: 'build' });
    const failed = await page.until('the build to fail', ({ build }) => build?.texts === 'failed');
    const line = failed.build?.diagnostics[0]?.at?.line ?? 0;
    const shown = await page.view.send({ kind: 'source', file: 'main.ista' });
    const lines = shown.kind === 'done' ? shown.result.text.split('\n') : [];
    expect(lines[line - 1]).toContain('id + "x"');
    expect(failures).toEqual([]);
  });

  it('refuses a build while a run lives, an edit on disk heard meanwhile', async () => {
    const { page, rewrite, failures } = await startedFixture();
    const first = await page.until('the first build', ({ build }) => build?.taken !== undefined);
    await page.view.send({ kind: 'pause' });
    await page.view.send({
      kind: 'start',
      function: first.build?.taken?.main ?? '',
      arguments: '[]',
    });
    await page.until('the run to live', ({ run }) => run?.life === 'live');
    rewrite('main.ista', (text) => text.replace('id + sent()', 'id + sent() + 40'));
    const ahead = await page.until('the edit to be heard', ({ build }) => build?.texts === 'ahead');
    expect(ahead.run?.life).toBe('live');
    expect(await page.view.send({ kind: 'build' })).toMatchObject({ kind: 'refused' });
    expect(page.view.get().build?.latest).toBe(1);
    await page.view.send({ kind: 'stop' });
    expect(await page.view.send({ kind: 'build' })).toMatchObject({ kind: 'done' });
    await page.until('the build asked for', ({ build }) => build?.taken?.number === 2);
    expect(failures).toEqual([]);
  });

  it('tells the page of a panel whose file was edited, that panel alone, and bundles it again', async () => {
    const { page, rewrite, fetched, failures } = await startedFixture();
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
    // A panel's file is no source of the program: its edit leaves the code the build's.
    expect(page.view.get().build).toMatchObject({ latest: 1, texts: 'built' });
    expect(failures).toEqual([]);
  });

  it("builds one stylesheet over the page's classes and a bundled panel's, found the one way", async () => {
    const { page, fetched } = await startedFixture();
    await page.until('the stand-in', ({ standIns }) => standIns.has('mail'));
    // The page's, read off its built script and its HTML; no panel's before one is bundled.
    const alone = await fetched(localAddresses.stylesheet(0));
    expect(alone.text).toContain('.hidden');
    expect(alone.text).toContain('.underline');
    expect(alone.text).toContain('.sm\\:block');
    expect(alone.text).not.toContain('.gap-2');
    await fetched(localAddresses.panel(outbox, 0));
    const both = await fetched(localAddresses.stylesheet(1));
    expect(both.text).toContain('.hidden');
    expect(both.text).toContain('.gap-2');
  });
});

/** A program of the shop running `call`, of what `imports` takes from its kit. */
const running = (call: string, ...imports: readonly string[]) =>
  [...imports, `live async fn main() -> Int: ${call}`, ''].join('\n');

const doubled = "from '/lib/kit/api' import doubled";

type Page = Awaited<ReturnType<typeof startedProject>>['page'];

/** The build numbered `latest`, asked for once the watch heard the code is none the last build read. */
async function builtOnceHeard(page: Page, latest: number) {
  await page.until(
    `the change to be heard before build ${latest}`,
    ({ build }) => build?.texts === 'ahead' && build.latest === latest - 1,
  );
  await page.view.send({ kind: 'build' });
  return page.until('the build asked for', ({ build }) => build?.latest === latest);
}

describe("a linked library whose manifest doesn't read", () => {
  it('is heard mended once the manifest is, nothing else touched', {
    timeout: longTestTimeout,
  }, async () => {
    const root = tempProject(shopLinkingKit(running('doubled(1)', doubled)));
    const kitManifest = join(root, 'kit/package.ista');
    const written = readFileSync(kitManifest, 'utf8');
    const { page, failures } = await startedProject(join(root, 'shop'), { entry: 'main.ista' });
    await page.until('the first build', ({ build }) => build?.taken !== undefined);

    writeFileSync(kitManifest, 'const package = 1\n');
    const broken = await builtOnceHeard(page, 2);
    expect(broken.build?.diagnostics.filter(({ severity }) => severity === 'error')).not.toEqual(
      [],
    );

    writeFileSync(kitManifest, written);
    // As the build in use read it: built again, with no build made.
    const mended = await page.until(
      'the library mended to be heard',
      ({ build }) => build?.texts === 'built',
    );
    expect(mended.build?.latest).toBe(2);
    expect(mended.build?.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(failures).toEqual([]);
  });
});

describe('a module added to a linked library, its import written first', () => {
  it.each([
    ['beside a module the program still reads', 'jobs', [doubled]],
    ['where the program reads nothing of the library any more', 'jobs', []],
    ['in a folder none of whose modules it reads', 'queue/jobs', [doubled]],
  ])(
    'is built with nothing else touched, %s',
    { timeout: longTestTimeout },
    async (_, module, others) => {
      const root = tempProject({
        ...shopLinkingKit(running('doubled(1)', doubled)),
        'kit/queue/old.ista': 'fn old() -> Int: 1\n',
      });
      const { page, failures } = await startedProject(join(root, 'shop'), { entry: 'main.ista' });
      await page.until('the first build', ({ build }) => build?.taken !== undefined);

      const imports = [...others, `from '/lib/kit/${module}' import tripled`];
      writeFileSync(join(root, 'shop/main.ista'), running('tripled(1)', ...imports));
      const missing = await builtOnceHeard(page, 2);
      expect(missing.build?.diagnostics.map(({ message }) => message)).toEqual([
        `No module is named '/lib/kit/${module}'.`,
      ]);

      writeFileSync(join(root, `kit/${module}.ista`), 'fn tripled(count: Int) -> Int: count * 3\n');
      const found = await builtOnceHeard(page, 3);
      expect(found.build?.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
      expect(failures).toEqual([]);
    },
  );
});

const kitFolder = /^kit(?=\/)/u;

describe('a change no watch tells of', () => {
  it('is heard all the same, nothing else touched', { timeout: longTestTimeout }, async () => {
    // Below the project, what lies in `node_modules` is never told (watched-folders.ts): a library
    // linked there stands for any change a watch misses.
    const linked = 'node_modules/kit';
    const files = Object.entries(shopLinkingKit(running('doubled(1)', doubled))).map(
      ([path, text]) =>
        [path.replace(kitFolder, `shop/${linked}`), text.replaceAll('../kit', linked)] as const,
    );
    const root = tempProject(Object.fromEntries(files));
    const { page, failures } = await startedProject(join(root, 'shop'), { entry: 'main.ista' });
    const first = await page.until('the first build', ({ build }) => build?.taken !== undefined);
    expect(first.build).toMatchObject({ texts: 'built', changed: [] });

    writeFileSync(
      join(root, 'shop', linked, 'api.ista'),
      'fn doubled(count: Int) -> Int: 2 * count\n',
    );
    const heard = await page.until('the change read', ({ build }) => build?.texts === 'ahead');
    expect(heard.build).toMatchObject({
      latest: 1,
      changed: [expect.stringContaining('api.ista')],
    });
    expect(failures).toEqual([]);
  });

  it('lets go of all it started when it fails before its server listens', async () => {
    // A folder for tokens that can't be made: its place is a file.
    const taken = join(tempProject(), 'taken');
    writeFileSync(taken, '');
    let living = 0;
    const started = startedProject(fixtureProject(), {
      tokens: join(taken, 'dev'),
      runners: () => {
        const runner = pairedRunner();
        living += 1;
        return {
          ...runner,
          kill: () => {
            living -= 1;
            runner.kill();
          },
        };
      },
    });
    await expect(started).rejects.toThrow();
    expect(living).toBe(0);
  });
});
