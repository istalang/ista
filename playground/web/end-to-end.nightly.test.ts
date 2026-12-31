/**
 * The web shell end to end, in a real browser and the page's own frame:
 * a program edited, built when asked and run, text put back read as built, Stop shown through an
 * edit of a program that runs, another example picked with its panels, and what the frame must do in either shell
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
  debuggerPill,
  debuggerShows,
  mailLeftToPerson,
  panel,
  ready,
  runMain,
  strip,
  tab,
  tabTitles,
} from '../frame/frame-driven.test-kit.ts';
import { buildPressed, topButton } from '../frame/top-button.test-kit.ts';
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

it('builds nothing of an edit until Build, which runs nothing, then runs the program as edited', {
  timeout,
}, async () => {
  const page = await opened();
  await typed(page, saying('edited once'));
  // An edit builds nothing: the button turns to Build, the badge says the build is behind.
  await build(page).getByText('Build 1, behind your code').waitFor();
  await page.getByTitle('Changed since the last build').waitFor();
  await buildPressed(page);
  await build(page).getByText('Build 2, up to date').waitFor();
  expect(await page.getByTitle('Changed since the last build').count()).toBe(0);
  // Build ran nothing.
  expect(await contextsListed(page)).toEqual([]);
  await runMain(page).click();
  const logs = await panel(page, 'Logs');
  await logs.getByText('edited once').waitFor();
  expect(await contextsListed(page)).toContain('main, not saved, returned');

  await typed(page, saying('edited twice'));
  // Something has run: what it left stays through the edit, and no build is offered beside it.
  await build(page).getByText('Build 2, behind your code').waitFor();
  expect(await logs.getByText('edited once').count()).toBe(1);
  expect(await strip(page).getByText('is ready').count()).toBe(0);
  await buildPressed(page);
  await build(page).getByText('Build 3, up to date').waitFor();
  expect(await contextsListed(page)).toEqual([]);
  await runMain(page).click();
  await logs.getByText('edited twice').waitFor();
  expect(await logs.getByText('edited once').count()).toBe(0);
});

it('reads text put back as built, and shows Stop through an edit of a program that runs', {
  timeout,
}, async () => {
  const page = await opened();
  await page.locator('.monaco-editor .view-line').first().click();
  await page.keyboard.press('Home');
  await page.keyboard.insertText('# A line above.\n');
  await build(page).getByText('Build 1, behind your code').waitFor();
  // The editor undoes the line and its break apart: undone until the text is the build's again.
  await expect
    .poll(async () => {
      await page.keyboard.press('ControlOrMeta+Z');
      return page.locator('header').textContent();
    })
    .toContain('Build 1, up to date');
  await topButton(page, 'Run main').waitFor();

  await pickExample(page, 'Loop');
  await build(page).getByText('Build 2, up to date').waitFor();
  await runMain(page).click();
  await topButton(page, 'Stop').waitFor();
  await page.locator('.monaco-editor .view-line').first().click();
  await page.keyboard.press('Home');
  await page.keyboard.insertText('# A line above.\n');
  await build(page).getByText('Build 2, behind your code').waitFor();
  // The loop still spins: it is stopped before anything is built.
  expect(await topButton(page, 'Build').count()).toBe(0);
  await topButton(page, 'Stop').click();
  await topButton(page, 'Build').waitFor();
  // What it left stays, marked ended, until the build after it.
  await (await debuggerPill(page)).getByText('Stopped', { exact: true }).waitFor();
});

it('shows another example’s panels once it is picked, and runs it', { timeout }, async () => {
  const page = await opened();
  await tab(page, 'Outbox').waitFor();
  expect(await tabTitles(page)).toEqual(expect.arrayContaining(['Outbox', 'Held mail']));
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
  await tab(page, 'Notes').waitFor();
  expect(await page.evaluate(() => document.body.dataset.saidStopped)).toBeUndefined();
  const titles = await tabTitles(page);
  expect(titles).not.toContain('Outbox');
  expect(titles).not.toContain('Held mail');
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

/** Where the keyboard is: in the code, in the tabs of the panels, or anywhere else of the page. */
const keyboardIn = (page: Page): Promise<'code' | 'tabs' | 'elsewhere'> =>
  page.evaluate(() => {
    const on = document.activeElement ?? document.body;
    if (on.closest('.monaco-editor') !== null) {
      return 'code';
    }
    return on.closest('nav[aria-label="Panels"]') === null ? 'elsewhere' : 'tabs';
  });

it('reaches the panels by Tab from the header, typing nothing into the code on the way', {
  timeout,
}, async () => {
  const page = await opened();
  const code = await codeShown(page);
  await runMain(page).focus();
  // As many presses as a person makes before giving up: the header's last controls, the code
  // pane, then the tabs.
  const presses = 12;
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
  // A press in the margin of the edited text takes and sets it there, and builds nothing.
  await build(page).getByText('Build 1, behind your code').waitFor();
  await editorMarginPressed(page, 25);
  await expect.poll(() => editorBreakpoints(page)).toEqual([]);
  await editorMarginPressed(page, 25);
  await expect.poll(() => editorBreakpoints(page)).toEqual(['25']);
  expect(await build(page).textContent()).toBe('Build 1, behind your code');
  await buildPressed(page);
  await build(page).getByText('Build 2, up to date').waitFor();
  await expect.poll(() => editorBreakpoints(page)).toEqual(['25']);
  await runMain(page).click();
  await debuggerShows(page, 'At a breakpoint');
  await expect.poll(() => editorMarked(page)).toContain('25:replay');
  await pickExample(page, 'Notes');
  await page.getByRole('button', { name: opensNotes }).click();
  await tab(page, 'Notes').waitFor();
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
  await buildPressed(page);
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
