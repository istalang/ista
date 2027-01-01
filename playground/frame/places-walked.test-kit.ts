/**
 * What the timeline says of each place looked back at, in a real browser: a part of the frame's
 * kit (frame-driven.test-kit.ts) that reads the timeline alone, so a walk over a long run asks
 * no stack of each place.
 */

import type { Page } from 'playwright';
import {
  firstPlace,
  lineHandle,
  paceLine,
  placeLooked,
  timeline,
  until,
} from './frame-driven.test-kit.ts';

/** What the timeline says of the place looked at. */
export interface PlaceShown {
  /** Whose replay it says it is, `requestLeave(reza)`. */
  readonly of: string;
  /** The track drawn as selected and those it is under, itself first (`selectedWithin`). */
  readonly within: readonly string[];
  /** The time beside its buttons, as a ruler writes one: `7 Jan, 19:44`. */
  readonly time: string;
  /** The time the ruler has over the line, the day of the label before where it says none. */
  readonly ruler: string;
}

const replayOf =
  /Replay(?<ran>.+?), (?:line \d+|\w+\.ista:\d+|before its first line|in code not shown)/u;
const dayAndClock = /(?<day>\d+ [A-Z][a-z]{2})(?: \d{4})?, (?<clock>\d\d:\d\d)$/u;

/** What the timeline says of the place looked at, now. */
async function placeShown(page: Page): Promise<PlaceShown> {
  const read = await timeline(page).evaluate((region) => {
    // The line is drawn over the edge it stands at: its middle is on it.
    const line = region.querySelector('[data-line]')?.getBoundingClientRect();
    const middle = line === undefined ? 0 : line.left + line.width / 2;
    const labels = [...region.querySelectorAll('[data-head] + div > span')];
    const at = labels.findLastIndex((its) => its.getBoundingClientRect().left <= middle);
    return {
      labels: labels.slice(0, at + 1).map((its) => its.textContent ?? ''),
      clock: region.querySelector('time')?.textContent ?? '',
    };
  });
  const { day, clock } = dayAndClock.exec(read.clock)?.groups ?? {};
  const label = read.labels.at(-1) ?? '';
  const dated = read.labels.findLast((each) => each.includes(','));
  return {
    of: replayOf.exec(await paceLine(page))?.groups?.ran ?? '',
    within: await selectedWithin(page),
    time: `${day}, ${clock}`,
    ruler: label.includes(',') ? label : `${dated?.split(',')[0]}, ${label}`,
  };
}

/**
 * The track drawn as selected and every track it is drawn under, itself first, each as it says
 * itself: a job's lane is under its context's row, a context under the one that began it.
 */
export function selectedWithin(page: Page): Promise<readonly string[]> {
  return timeline(page)
    .getByRole('group', { name: 'What ran' })
    .evaluate((group) => {
      const rows = [...group.querySelectorAll('button[aria-pressed]')];
      // A row is set in by how deep it is: the width of what it begins with.
      const depthOf = (row: Element | undefined) =>
        row?.firstElementChild?.getBoundingClientRect().width ?? 0;
      const within = rows.filter((row) => row.getAttribute('aria-pressed') === 'true').slice(0, 1);
      for (const row of rows.slice(0, rows.indexOf(within[0] ?? group)).toReversed()) {
        if (depthOf(row) < depthOf(within.at(-1))) {
          within.push(row);
        }
      }
      return within.map((row) => row.getAttribute('aria-label') ?? '');
    });
}

/**
 * Moves the line to the first place of all: the places of a path just shown come as the session
 * says them, so Home is pressed until the line stands at the first of those it ends with.
 */
export async function lookedAtFirst(page: Page): Promise<void> {
  const line = lineHandle(page);
  await line.focus();
  await until('the line at the first place', async () => {
    const held = await line.getAttribute('aria-valuemax');
    await page.keyboard.press('Home');
    await page.waitForTimeout(300);
    const isFirst =
      held === (await line.getAttribute('aria-valuemax')) &&
      (await line.getAttribute('aria-valuenow')) === (await line.getAttribute('aria-valuemin'));
    return isFirst ? { stands: undefined } : { stood: `of ${held} places` };
  });
}

/**
 * Whether the track lit at `place` is of the context its bar says: that context's own row, or a
 * job's lane under it, which is what a place a job ran lights.
 */
export const isOfItsContext = ({ of, within }: PlaceShown): boolean =>
  within.some((track) => track.startsWith(of));

/** Walks from the present back to the first line anybody ran: what the timeline said of each place. */
export async function placesBack(page: Page): Promise<readonly PlaceShown[]> {
  const first = await firstPlace(page);
  const shown: PlaceShown[] = [];
  do {
    // biome-ignore lint/performance/noAwaitInLoops: a person moves one at a time.
    const before = await placeLooked(page);
    await lineHandle(page).press('ArrowLeft');
    await until('the line to move', async () => {
      const place = await placeLooked(page);
      return place === before ? { stood: `at ${place ?? 'the present'}` } : { stands: true };
    });
    shown.push(await placeShown(page));
  } while ((await placeLooked(page)) !== first);
  return shown;
}
