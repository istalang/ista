/**
 * The timeline's line dragged by hand in a real browser, and the places the steps come to, for a
 * drag to be held against: a part of the frame's kit (frame-driven.test-kit.ts).
 */

import type { Page } from 'playwright';
import {
  firstPlace,
  lineHandle,
  lineStands,
  placeLooked,
  timeline,
  until,
} from './frame-driven.test-kit.ts';

/** Drags the line from its handle to `left`, pixels from the left of the tracks, in small moves. */
export async function draggedTo(page: Page, left: number): Promise<void> {
  const handle = await lineHandle(page).boundingBox();
  const { left: at } = await lineStands(page);
  if (handle === null) {
    throw new Error('The line has no handle in sight.');
  }
  const from = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + left - at, from.y, { steps: 12 });
  await page.mouse.up();
}

/** The place the line comes to from `before`; undefined at the present, or where it goes nowhere. */
function movedTo(page: Page, before: string): Promise<string | undefined> {
  const goesNowhere = 1500;
  const moved = async () => {
    const place = await placeLooked(page);
    return place === before ? { stood: before } : { stands: place };
  };
  return until('the line to move', moved, goesNowhere).catch(() => undefined);
}

/**
 * Every place come to by stepping over what ran, from the first there is: `presses` steps by each
 * key of `keys`, one after the other, as far as each leads.
 */
export async function placesStepped(
  page: Page,
  keys: readonly string[],
  presses: number,
): Promise<ReadonlySet<string>> {
  const met = new Set([(await firstPlace(page)) ?? '']);
  for (const key of keys) {
    // biome-ignore-start lint/performance/noAwaitInLoops: a person steps one at a time.
    await lineHandle(page).press('Home');
    for (let pressed = 0; pressed < presses; pressed += 1) {
      const before = await placeLooked(page);
      if (before === undefined) {
        break;
      }
      await page.keyboard.press(key);
      const place = await movedTo(page, before);
      if (place === undefined) {
        break;
      }
      met.add(place);
    }
    // biome-ignore-end lint/performance/noAwaitInLoops: a person steps one at a time.
  }
  return met;
}

/**
 * Drags the line slowly from the first place there is to the present, as far as the page is wide
 * and then on by the box scrolling under the pointer: every place it stood at on the way.
 */
export async function draggedSlowly(page: Page): Promise<ReadonlySet<string>> {
  const met = new Set([(await firstPlace(page)) ?? '']);
  await lineHandle(page).press('Home');
  await until('the first place', async () => {
    const place = await placeLooked(page);
    return place === undefined ? { stood: 'the present' } : { stands: place };
  });
  const handle = await lineHandle(page).boundingBox();
  const region = await timeline(page).boundingBox();
  if (handle === null || region === null) {
    throw new Error('The line has no handle in sight.');
  }
  const y = handle.y + handle.height / 2;
  let x = handle.x + handle.width / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  const right = region.x + region.width - 24;
  // Read as the page draws it: a reading from here would miss what it scrolls past meanwhile.
  await page.evaluate(() => {
    const line = document.querySelector('[data-line]');
    const places: string[] = [];
    const observer = new MutationObserver(() => {
      places.push(line?.getAttribute('data-place') ?? '');
      document.body.dataset.met = places.join(' ');
    });
    if (line !== null) {
      observer.observe(line, { attributes: true, attributeFilter: ['data-place'] });
    }
  });
  // biome-ignore-start lint/performance/noAwaitInLoops: a hand moves a pointer a little at a time.
  while ((await placeLooked(page)) !== undefined) {
    x = Math.min(right, x + 2);
    await page.mouse.move(x, y);
  }
  // biome-ignore-end lint/performance/noAwaitInLoops: a hand moves a pointer a little at a time.
  await page.mouse.up();
  const places = await page.evaluate(() => document.body.dataset.met ?? '');
  return new Set([...met, ...places.split(' ')]);
}
