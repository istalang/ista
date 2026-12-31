/**
 * The project's own files listed for `ista dev`'s page and written by it
 * (project-edits.ts), over a started playground: the page's commands, the server and the
 * disk, as a person's save crosses them. What is never written is asked for as a hostile page
 * would.
 */

import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { tempProject } from '../../../../../test/project.test-kit.ts';
import { longTestTimeout } from '../../../../../test/timeouts.ts';
import { digestOfText } from '../../../../playground/build/program-builds.ts';
import { refusalOf, resultOf } from '../../../../playground/protocol/page-commands.ts';
import { shopLinkingKit } from '../../../../project/packages/packages.test-kit.ts';
import { startedProject } from '../dev-playground.test-kit.ts';
import { main, own, prices, startedShop } from '../shop.test-kit.ts';
import { ProjectEdits } from './project-edits.ts';

describe("the project's own files, for its page", () => {
  it('lists each with the text the disk holds, a library’s and the std’s left out', {
    timeout: longTestTimeout,
  }, async () => {
    const { shop, listed } = await startedShop();
    const { root, main: begins, files } = await listed();
    expect(root).toBe(pathToFileURL(shop).href);
    expect(begins).toBe('main.ista');
    // Its manifest and its lock are `.ista` files of its own, as any.
    expect(Object.keys(files)).toEqual(own);
    expect(files).toMatchObject({
      'main.ista': { text: main, digest: digestOfText(main) },
      'prices.ista': { text: prices, digest: digestOfText(prices) },
    });
  });

  it('writes a file listed, which the page then hears is ahead of the build, nothing built', {
    timeout: longTestTimeout,
  }, async () => {
    const { shop, page, listed, save } = await startedShop();
    const edited = 'const price: Int = 21\n';
    await listed();
    const saved = await save('prices.ista', edited, digestOfText(prices));
    expect(resultOf(saved)).toEqual({ digest: digestOfText(edited) });
    expect(readFileSync(join(shop, 'prices.ista'), 'utf8')).toBe(edited);
    const ahead = await page.until('the save to be heard', ({ build }) => build?.texts === 'ahead');
    expect(ahead.build).toMatchObject({ latest: 1, changed: ['prices.ista'] });
    expect((await listed()).files['prices.ista']).toEqual({
      text: edited,
      digest: digestOfText(edited),
    });
  });

  it('keeps a file listed once its import is taken away, and makes one the disk lost again', {
    timeout: longTestTimeout,
  }, async () => {
    const { shop, page, listed, save } = await startedShop();
    await listed();
    const alone = 'live async fn main() -> Int: 1\n';
    await save('main.ista', alone, digestOfText(main));
    await page.until('the save to be heard', ({ build }) => build?.texts === 'ahead');
    expect(Object.keys((await listed()).files)).toEqual(own);

    // No module of the program any more, and still a file the page edits: its change is told.
    const { disk: moves } = page.view.get();
    writeFileSync(join(shop, 'prices.ista'), `${prices}// noted\n`);
    await page.until('the change of a file no module imports', ({ disk }) => disk > moves);
    expect((await listed()).files['prices.ista']?.text).toBe(`${prices}// noted\n`);
    writeFileSync(join(shop, 'prices.ista'), prices);

    rmSync(join(shop, 'prices.ista'));
    expect(Object.keys((await listed()).files)).toEqual(
      own.filter((file) => file !== 'prices.ista'),
    );
    expect(refusalOf(await save('prices.ista', 'x', digestOfText(prices)))).toContain(
      'changed on the disk',
    );
    expect(resultOf(await save('prices.ista', prices, undefined))).toBeDefined();
    expect(readFileSync(join(shop, 'prices.ista'), 'utf8')).toBe(prices);
  });

  it('refuses a write over a text the page did not read, the disk’s left as it is', {
    timeout: longTestTimeout,
  }, async () => {
    const { shop, listed, save } = await startedShop();
    await listed();
    const theirs = 'const price: Int = 3\n';
    writeFileSync(join(shop, 'prices.ista'), theirs);
    const refused = await save('prices.ista', 'const price: Int = 4\n', digestOfText(prices));
    expect(refusalOf(refused)).toContain('changed on the disk');
    expect(readFileSync(join(shop, 'prices.ista'), 'utf8')).toBe(theirs);
  });
});

describe('whether a file a page may edit moved on the disk', () => {
  it('is said once per change of which there are or of one’s text, and not while all stand', () => {
    const root = tempProject({ 'main.ista': 'one\n', 'prices.ista': 'two\n' });
    const files = ['main.ista', 'prices.ista'].map((path) => ({
      path,
      module: path,
      text: '',
      digest: '',
    }));
    const edits = new ProjectEdits({ root, files: () => ({ files, entry: 'main.ista' }) });
    expect(edits.moved()).toBe(true);
    expect(edits.moved()).toBe(false);
    writeFileSync(join(root, 'prices.ista'), 'two and more\n');
    expect(edits.moved()).toBe(true);
    expect(edits.moved()).toBe(false);
    rmSync(join(root, 'prices.ista'));
    expect(edits.moved()).toBe(true);
    expect(edits.moved()).toBe(false);
  });
});

describe('what a page may not write', () => {
  it('is every name the server did not list: a library’s, the std’s, a way out, a path', {
    timeout: longTestTimeout,
  }, async () => {
    const { root, shop, listed, save } = await startedShop();
    await listed();
    const kit = join(root, 'kit/api.ista');
    const kitText = readFileSync(kit, 'utf8');
    const hostile = [
      '../kit/api.ista',
      'std:prelude.ista',
      '../made.ista',
      '../shop/main.ista',
      './main.ista',
      'sub/../main.ista',
      join(shop, 'main.ista'),
      pathToFileURL(join(shop, 'main.ista')).href,
      '/etc/hosts',
      'unlisted.ista',
      'Main.ista',
      '',
    ];
    for (const name of hostile) {
      // biome-ignore lint/performance/noAwaitInLoops: one write after another, each checked.
      const answered = await save(name, 'written\n', undefined);
      expect(refusalOf(answered), name).toContain('is no file of the project');
    }
    expect(readFileSync(kit, 'utf8')).toBe(kitText);
    expect(readFileSync(join(shop, 'main.ista'), 'utf8')).toBe(main);
    expect(existsSync(join(root, 'made.ista'))).toBe(false);
    expect(existsSync(join(shop, 'unlisted.ista'))).toBe(false);
  });

  it('is a file of the program that a link leads out of the project’s folder', {
    timeout: longTestTimeout,
  }, async () => {
    const outside = tempProject({ 'prices.ista': prices });
    const root = tempProject(shopLinkingKit(main));
    symlinkSync(join(outside, 'prices.ista'), join(root, 'shop/prices.ista'));
    const { page } = await startedProject(join(root, 'shop'), { entry: 'main.ista' });
    await page.until('the first build', ({ build }) => build?.taken !== undefined);

    const listed = resultOf(await page.view.send({ kind: 'files' }));
    expect(Object.keys(listed?.files ?? {})).toEqual(own.filter((file) => file !== 'prices.ista'));
    const answered = await page.view.send({
      kind: 'save',
      file: 'prices.ista',
      text: 'written\n',
      of: digestOfText(prices),
    });
    expect(refusalOf(answered)).toContain('outside the project');
    expect(readFileSync(join(outside, 'prices.ista'), 'utf8')).toBe(prices);
  });

  it('is a file whose folder a link leads out, and one behind a link whose end is gone', {
    timeout: longTestTimeout,
  }, async () => {
    const outside = tempProject({ 'in/prices.ista': prices });
    const moved = main.replace('./prices', './in/prices');
    const root = tempProject(shopLinkingKit(moved));
    const shop = join(root, 'shop');
    symlinkSync(join(outside, 'in'), join(shop, 'in'));
    const { page } = await startedProject(shop, { entry: 'main.ista' });
    await page.until('the first build', ({ build }) => build?.taken !== undefined);
    await page.view.send({ kind: 'files' });
    const save = (of: string | undefined) =>
      page.view.send({ kind: 'save', file: 'in/prices.ista', text: 'written\n', of });

    expect(refusalOf(await save(digestOfText(prices)))).toContain('outside the project');
    // The file gone, its folder still leads out.
    rmSync(join(outside, 'in/prices.ista'));
    expect(refusalOf(await save(undefined))).toContain('outside the project');
    // A link in the project's own folder, its end gone.
    rmSync(join(shop, 'in'));
    mkdirSync(join(shop, 'in'));
    symlinkSync(join(outside, 'gone.ista'), join(shop, 'in/prices.ista'));
    expect(refusalOf(await save(undefined))).toContain('outside the project');
    expect(existsSync(join(outside, 'gone.ista'))).toBe(false);
    expect(existsSync(join(outside, 'in/prices.ista'))).toBe(false);
  });
});
