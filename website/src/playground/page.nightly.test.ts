/**
 * The site's playground in a real browser (page.ts, as src/pages/playground.astro holds it), with
 * the site's own examples: what a person meets on a first visit, and that an example can be
 * followed. The picker is the canvas's menu, the page is drawn in its own fonts at the header's
 * height, an example leaves its call to the person, and a run paused in the debugger before its first
 * start is stepped one timer at a time. Looked back at, a run over several days says at every place
 * the time that place is of.
 *
 * Driven and read as a person does it, by the frame's own kit
 * (playground/frame/frame-driven.test-kit.ts).
 */

import { openedPage } from 'ista-playground/browser.test-kit';
import {
  buildStands,
  contextStands,
  control,
  debuggerShows,
  marksDrawn,
  paceLine,
  paceSays,
  panel,
  ready,
  runMain,
  selected,
  selectedTrack,
  standCounts,
  steppedByKey,
  timelineShown,
} from 'ista-playground/frame/frame-driven.test-kit';
import { draggedSlowly, placesStepped } from 'ista-playground/frame/line-dragged.test-kit';
import {
  isOfItsContext,
  placesBack,
  selectedWithin,
} from 'ista-playground/frame/places-walked.test-kit';
import {
  exampleMenu,
  examplePicker,
  pickExample,
} from 'ista-playground/web/testing/example-picked.test-kit';
import { expect, it } from 'vitest';
import { pageConfig } from '../../../playground/vite.config.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { examples } from './examples.ts';

const timeout = longTestTimeout;

/** This folder served as the playground's own workspace is: the same plugins, another root. */
const config = { ...pageConfig, root: import.meta.dirname };

type Page = Awaited<ReturnType<typeof openedPage>>;

const wide = { width: 1440, height: 900 };

/** The site's page opened, its editor up and its first build taken. */
async function opened(): Promise<Page> {
  const page = await openedPage('testing/page.html', config);
  await page.setViewportSize(wide);
  await page.locator('.monaco-editor').first().waitFor();
  await ready(page);
  return page;
}

const everyAwait = /^At every await/u;
const over = /^Step over: /u;
const toTheEnd = /^To the end: /u;
const ofRezaTrack = /^requestLeave\(reza\)/u;
const ofMainTrack = /^main, /u;
const ofSaraTrack = /^requestLeave\(sara\)/u;
const nextContext = /^Next context: /u;
const waitsForSara = 'The step stopped: askManager for requestLeave(sara) waits for your answer.';
const clockOf = (page: Page) => page.locator('time').textContent();
const ofReza = /^requestLeave\(reza\): .*, saved, /u;
/** How often Reza's manager is reminded, two days apart. */
const reminders = 3;
const geistMonoFirst = /^"?Geist Mono"?,/u;
const geistFirst = /^"?Geist"?,/u;
const COSTS = 'Opening another example replaces the code and starts clean.';

it('opens on the first example, its picker a menu saying what each does', { timeout }, async () => {
  const page = await opened();
  const [first] = examples;
  expect(await examplePicker(page).textContent()).toContain(first.title);
  expect(await page.getByText(COSTS).count()).toBe(0);
  await examplePicker(page).click();
  await page.getByText(COSTS).waitFor();
  const choices = await exampleMenu(page)
    .getByRole('menuitem')
    .evaluateAll((items) =>
      items.map((item) => [...item.children].map((part) => part.textContent)),
    );
  expect(choices).toEqual(examples.map(({ title, description }) => [title, description]));
  await page.keyboard.press('Escape');
  expect(await page.getByText(COSTS).count()).toBe(0);
});

it('is drawn in its own fonts, its header as tall as the design’s', { timeout }, async () => {
  const page = await opened();
  const drawn = await page.evaluate(async () => {
    await document.fonts.ready;
    const frame = document.querySelector('[data-ista-frame]');
    const codeOf = (line: Element | null) => {
      if (line === null) {
        return;
      }
      const { fontFamily, fontSize, lineHeight } = getComputedStyle(line);
      return {
        fontFamily,
        fontSize,
        lineHeight,
        isLoaded: document.fonts.check(`${fontSize} ${fontFamily}`),
      };
    };
    const loaded = [...document.fonts]
      .filter(({ status, family }) => status === 'loaded' && family.includes('Geist'))
      .map(({ family }) => family.replaceAll('"', ''));
    return {
      family: frame === null ? '' : getComputedStyle(frame).fontFamily,
      loaded: [...new Set(loaded)].toSorted((one, other) => one.localeCompare(other)),
      header: document.querySelector('header')?.getBoundingClientRect().height,
      code: codeOf(document.querySelector('.monaco-editor .view-line')),
    };
  });
  expect(drawn.family).toMatch(geistFirst);
  expect(drawn.loaded).toEqual(['Geist', 'Geist Mono']);
  expect(drawn.header).toBe(50);
  expect(drawn.code?.fontFamily).toMatch(geistMonoFirst);
  expect(drawn.code).toMatchObject({ fontSize: '13px', lineHeight: '23px', isLoaded: true });
});

it('leaves Rollout’s deploy to the person, the clock staying until it is answered', {
  timeout,
}, async () => {
  const page = await opened();
  await pickExample(page, 'Rollout');
  await buildStands(page, 2);
  await runMain(page).click();
  await standCounts(page, 'Calls', 1);
  const calls = await panel(page, 'Calls');
  await calls.getByText('deploy').first().waitFor();
  await paceSays(page, 'Waiting for you: deploy. The clock stays here until then.');
  expect(await page.getByText('The program is over').count()).toBe(0);
});

it('steps a run paused before its first start, one timer at a time', { timeout }, async () => {
  const page = await opened();
  await pickExample(page, 'A timer');
  await buildStands(page, 2);
  await (await panel(page, 'Debugger')).getByRole('button', { name: everyAwait }).click();
  await paceSays(page, 'The next run starts paused');
  await runMain(page).click();
  await paceSays(page, 'Next is the timer for main');
  const logs = await panel(page, 'Logs');
  await logs.getByText('3 minutes left').waitFor();
  expect(await logs.getByText('2 minutes left').count()).toBe(0);
  // Over lets one timer through and stands on the loop's line, then on the one that logs, its log
  // not there yet, and on the next it is.
  for (const line of ['line 7', 'line 8']) {
    // biome-ignore lint/performance/noAwaitInLoops: a person steps one at a time.
    await timelineShown(page);
    await control(page, over).click();
    await expect.poll(() => paceLine(page)).toContain(`main, ${line}`);
    await panel(page, 'Logs');
    await logs.getByText('3 minutes left').waitFor();
    expect(await logs.getByText('2 minutes left').count()).toBe(0);
  }
  await timelineShown(page);
  await control(page, over).click();
  await panel(page, 'Logs');
  await logs.getByText('2 minutes left').waitFor();
  expect(await logs.getByText('1 minutes left').count()).toBe(0);
});

/** The line of the leave example that reads `code`, as the debugger's stack names it. */
function lineOfLeave(code: string): string {
  const [{ text }] = examples;
  return `main.ista:${text.split('\n').findIndex((line) => line.trim() === code) + 1}`;
}

it('steps one request on while the other waits for the person, and says who main waits for', {
  timeout,
}, async () => {
  const page = await opened();
  await runMain(page).click();
  await standCounts(page, 'Calls', 2);
  await selected(page, 'requestLeave(reza)');
  await debuggerShows(page, 'Awaiting');
  const day = await clockOf(page);
  // Reza's wait is over once his reminder is due, whoever Sara waits for.
  const reminded = await steppedByKey(page, 'F10');
  expect(reminded.stack[0]?.[1]).toBe(lineOfLeave('reminders += 1'));
  expect(await selectedTrack(page)).toMatch(ofRezaTrack);
  expect(await clockOf(page)).not.toBe(day);
  // His own question is open still, and hers.
  await standCounts(page, 'Calls', 1);
  const next = await steppedByKey(page, 'F10');
  expect(next.stack[0]?.[1]).toBe(lineOfLeave('const boss = managerOf(request.employee)'));
  const back = await steppedByKey(page, 'Shift+F10');
  expect(back.stack).toEqual(reminded.stack);

  // `main` waits for Sara, and she for the person: no reminder of hers is run for it.
  await control(page, toTheEnd).click();
  await selected(page, 'main');
  const stopped = await clockOf(page);
  await page.keyboard.press('F10');
  await page.getByText(waitsForSara).waitFor();
  expect(await clockOf(page)).toBe(stopped);
  expect(await selectedTrack(page)).toMatch(ofMainTrack);
  await paceSays(page, 'Paused');
  // Next context leads to her, where she waits, running nothing.
  expect(await control(page, nextContext).textContent()).toBe('requestLeave(sara)');
  await page.keyboard.press('F9');
  // Where she waits is in the job she delegated: its lane is lit, under her row.
  await expect
    .poll(() => selectedWithin(page))
    .toEqual(expect.arrayContaining([expect.stringMatching(ofSaraTrack)]));
  expect(await clockOf(page)).toBe(stopped);
  await standCounts(page, 'Calls', 1);
});

it('says at every place looked back at the time it is of, and selects its context', {
  timeout,
}, async () => {
  const page = await opened();
  await runMain(page).click();
  await standCounts(page, 'Calls', 2);
  // Sara's leave is answered at once; Reza's waits, reminded every two days.
  // The oldest call to answer has its form at once.
  const calls = await panel(page, 'Calls');
  await calls.getByRole('textbox').first().fill('mina');
  await calls.getByText('true', { exact: true }).click();
  await calls.getByRole('button', { name: 'Send answer' }).click();
  await contextStands(page, 'requestLeave(sara), returned');
  // The clock's menu shuts at each move: it is opened for each day.
  const dayOn = async () => {
    await page.getByRole('button', { name: 'Move the clock' }).click();
    await page.getByRole('button', { name: '+1 day' }).click();
  };
  for (let reminder = 1; reminder <= reminders; reminder += 1) {
    // biome-ignore-start lint/performance/noAwaitInLoops: each reminder follows the one before.
    await dayOn();
    await dayOn();
    // His first save, then two a reminder: it went off, and the manager was told.
    await expect
      .poll(async () => (await marksDrawn(page)).filter((mark) => ofReza.test(mark)).length)
      .toBe(1 + reminder * 2);
    // biome-ignore-end lint/performance/noAwaitInLoops: each reminder follows the one before.
  }

  const places = await placesBack(page);
  expect(places.map(({ time }) => time)).toEqual(places.map(({ ruler }) => ruler));
  // The day it all began, and a day for each reminder.
  expect(new Set(places.map(({ time }) => time)).size).toBe(1 + reminders);
  expect(places.filter((place) => !isOfItsContext(place))).toEqual([]);

  // A slow drag over it all stands at every place the steps do.
  const stepped = await placesStepped(page, ['F11', 'F10', 'F9'], 6);
  expect(stepped.size).toBeGreaterThan(8);
  const dragged = await draggedSlowly(page);
  expect([...stepped].filter((place) => !dragged.has(place))).toEqual([]);
});
