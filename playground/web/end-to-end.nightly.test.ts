/**
 * The web shell end to end, in a real browser and the page's own frame:
 * a program edited and run,
 * another example picked with its panels, and what the frame must do in either shell
 * (../frame/both-shells.test-kit.ts): a held call answered, the run walked back and forward with
 * the editor's lines marked, an endless loop stopped while the page stays alive.
 *
 * The shell's own tests keep a stub frame (web-shell.nightly.test.ts); here a person's presses go
 * through the frame's header, tabs, panels and timeline, on the tests' examples (testing/).
 */

import type { Page } from 'playwright';
import { expect, it } from 'vitest';
import { longTestTimeout } from '../../test/timeouts.ts';
import { openedPage } from '../browser.test-kit.ts';
import { bothShellsTests } from '../frame/both-shells.test-kit.ts';
import {
  contextsListed,
  debuggerShows,
  mailLeftToPerson,
  panel,
  ready,
  runMain,
  sideTitles,
  stand,
  strip,
  timelineShown,
} from '../frame/frame-driven.test-kit.ts';
import {
  editorBreakpoints,
  editorMarginPressed,
  editorMarked,
  editorValues,
} from './testing/editor-marked.test-kit.ts';
import { examplePicker, pickExample } from './testing/example-picked.test-kit.ts';

const timeout = longTestTimeout;

const wide = { width: 1400, height: 1000 };
const tall = { width: 1400, height: 1400 };

/** The test page opened in the frame, its first build taken. */
async function opened(): Promise<Page> {
  const page = await openedPage('web/testing/framed.html');
  await page.setViewportSize(wide);
  await page.locator('.monaco-editor').first().waitFor();
  await ready(page);
  return page;
}

/** The answer that opens the example asked for over edited code. */
const opensNotes = /^Open Notes/u;

/** The line that keeps a program from building, as the editor draws it. */
const brokenLine = /^fn.!$/u;

/** The row of a wait on a timer. */
const timerWaits = /timer.*since .*until /u;

const buildSaid = /^Build \d+/u;
const build = (page: Page) => page.locator('header').getByText(buildSaid);

/**
 * Replaces the program with `lines`, typed as a person types them: the editor keeps a line's
 * indentation at Enter, so a line gives only the spaces it adds.
 */
async function typed(page: Page, lines: readonly string[]): Promise<void> {
  await page.locator('.monaco-editor').first().click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Backspace');
  for (const line of lines) {
    // biome-ignore lint/performance/noAwaitInLoops: keys are pressed one after another.
    await page.keyboard.insertText(line);
    await page.keyboard.press('Enter');
  }
}

/** A program logging `said`, as `typed` takes it. */
const saying = (said: string): readonly string[] => [
  "from '/std/log' import * as log",
  'live async fn main() -> Int:',
  `  log.info("${said}")`,
  '41',
];

it('runs a program as it was edited, and offers the build of an edit made after a run', {
  timeout,
}, async () => {
  const page = await opened();
  await typed(page, saying('edited once'));
  // Nothing has run: the new build is taken by itself.
  await build(page).getByText('Build 2, up to date').waitFor();
  await runMain(page).click();
  const logs = await panel(page, 'Logs');
  await logs.getByText('edited once').waitFor();

  await typed(page, saying('edited twice'));
  // Something has run: the next build is offered, and the page goes on showing the old run.
  await strip(page).getByText('Build 3 is ready.').waitFor();
  expect(await logs.getByText('edited once').count()).toBe(1);
  await timelineShown(page);
  expect(await contextsListed(page)).toContain('main, not saved, returned');
  await page.getByRole('button', { name: 'Switch to build 3' }).click();
  await build(page).getByText('Build 3, up to date').waitFor();
  expect(await contextsListed(page)).toEqual([]);
  await panel(page, 'Logs');
  await runMain(page).click();
  await logs.getByText('edited twice').waitFor();
  expect(await logs.getByText('edited once').count()).toBe(0);
});

it('shows another example’s panels once it is picked, and runs it', { timeout }, async () => {
  const page = await opened();
  await stand(page, 'Held mail');
  expect(await sideTitles(page)).toContain('Outbox');
  // Nothing ran, so nothing is said to have stopped, not for a moment.
  await panel(page, 'Debugger');
  await page.evaluate(() => {
    const look = () => {
      if (document.body.textContent.includes('Panels show what they last held')) {
        document.body.dataset.saidStopped = '';
      }
    };
    new MutationObserver(look).observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  // On a page as small as a phone the picker is still named for what it picks.
  const size = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 700 });
  expect(await examplePicker(page).count()).toBe(1);
  await page.setViewportSize(size ?? wide);
  await pickExample(page, 'Notes');
  await stand(page, 'Notes');
  expect(await page.evaluate(() => document.body.dataset.saidStopped)).toBeUndefined();
  expect(await sideTitles(page)).not.toContain('Outbox');
  await runMain(page).click();
  const notes = await panel(page, 'Notes');
  await notes.getByText('noted: second').waitFor();
  expect(await notes.getByRole('listitem').allInnerTexts()).toEqual([
    'noted: first',
    'noted: second',
  ]);
});

it('shows all of the row of a wait on a timer, however narrow its panel', {
  timeout,
}, async () => {
  const page = await opened();
  await mailLeftToPerson(page);
  await runMain(page).click();
  const shown = await panel(page, 'Debugger');
  const row = shown.getByRole('button').filter({ hasText: timerWaits });
  await row.waitFor();
  /** Which words of the row are cut short, or squeezed to nothing. */
  const cut = () =>
    row.evaluate((button) =>
      [...button.querySelectorAll('span')]
        .filter(({ children, textContent }) => children.length === 0 && textContent !== '')
        .filter(({ scrollWidth, clientWidth }) => clientWidth === 0 || scrollWidth > clientWidth)
        .map(({ textContent }) => textContent),
    );
  // A panel narrow in a wide frame, then a frame narrow itself.
  await shown.evaluate((article) => {
    article.style.width = '272px';
  });
  expect((await row.boundingBox())?.width).toBeLessThanOrEqual(272);
  expect(await cut(), 'a panel 272 px wide').toEqual([]);
  await shown.evaluate((article) => {
    article.style.width = '';
  });
  await page.setViewportSize({ width: 900, height: 1000 });
  expect(await cut(), 'a page 900 px wide').toEqual([]);
});

/** The program's text as the editor draws it. */
const codeShown = (page: Page): Promise<string | null> =>
  page.locator('.monaco-editor .view-lines').first().textContent();

/** Where the keyboard is: in the code, in the tabs of the bottom panel, or anywhere else of the page. */
const keyboardIn = (page: Page): Promise<'code' | 'tabs' | 'elsewhere'> =>
  page.evaluate(() => {
    const on = document.activeElement ?? document.body;
    if (on.closest('.monaco-editor') !== null) {
      return 'code';
    }
    return on.closest('nav[aria-label="Bottom panels"]') === null ? 'elsewhere' : 'tabs';
  });

it('reaches the bottom panel by Tab from the header, typing nothing into the code on the way', {
  timeout,
}, async () => {
  const page = await opened();
  const code = await codeShown(page);
  await runMain(page).focus();
  // As many presses as a person makes before giving up: the header's last controls, the icons
  // and the side panel, the code, then the tabs under it.
  const presses = 30;
  const went: string[] = [];
  for (let press = 0; press < presses && went.at(-1) !== 'tabs'; press += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: keys are pressed one after another.
    await page.keyboard.press('Tab');
    went.push(await keyboardIn(page));
  }
  expect(await codeShown(page)).toBe(code);
  expect(went.at(-1), `Tab went through: ${went.join(', ')}`).toBe('tabs');
});

it('keeps a breakpoint on its line as lines are typed above it, and drops it with the program', {
  timeout,
}, async () => {
  const page = await opened();
  await editorMarginPressed(page, 24);
  await expect.poll(() => editorBreakpoints(page)).toEqual(['24']);
  await page.locator('.monaco-editor .view-line').first().click();
  await page.keyboard.press('Home');
  await page.keyboard.insertText('# A line above.\n');
  // As the editor next draws, and once it is built.
  await expect.poll(() => editorBreakpoints(page)).toEqual(['25']);
  await build(page).getByText('Build 2, up to date').waitFor();
  await expect.poll(() => editorBreakpoints(page)).toEqual(['25']);
  await runMain(page).click();
  await debuggerShows(page, 'At a breakpoint');
  await expect.poll(() => editorMarked(page)).toContain('25:replay');
  await pickExample(page, 'Notes');
  await page.getByRole('button', { name: opensNotes }).click();
  await stand(page, 'Notes');
  await expect.poll(() => editorBreakpoints(page)).toEqual([]);
});

it('keeps a breakpoint on its line as code left with an error is mended after a reload', {
  timeout,
}, async () => {
  const page = await opened();
  // The errors are listed under the code: every line is in sight beside them.
  await page.setViewportSize(tall);
  await editorMarginPressed(page, 24);
  await expect.poll(() => editorBreakpoints(page)).toEqual(['24']);
  const typedFirst = async (text: string) => {
    await page.locator('.monaco-editor .view-line').first().click();
    await page.keyboard.press('Home');
    await page.keyboard.insertText(text);
  };
  await typedFirst('fn !\n');
  await expect.poll(() => editorBreakpoints(page)).toEqual(['25']);
  await page.reload();
  // No build of this session's works, so the page has the text alone to go by.
  await page.locator('header').getByText('No build yet').waitFor();
  await expect.poll(() => editorBreakpoints(page)).toEqual(['25']);
  await typedFirst('# One.\n# Two.\n# Three.\n');
  await expect.poll(() => editorBreakpoints(page)).toEqual(['28']);
  await page.locator('.monaco-editor .view-line').filter({ hasText: brokenLine }).click();
  await page.keyboard.press('Home');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Backspace');
  await build(page).getByText('up to date').waitFor();
  await expect.poll(() => editorBreakpoints(page)).toEqual(['27']);
});

bothShellsTests({
  marginPressed: editorMarginPressed,
  breakpoints: editorBreakpoints,
  codeMarked: editorMarked,
  codeValues: editorValues,
  fixture: opened,
  looping: async () => {
    const page = await opened();
    await pickExample(page, 'Loop');
    await build(page).getByText('Build 2, up to date').waitFor();
    return page;
  },
});
