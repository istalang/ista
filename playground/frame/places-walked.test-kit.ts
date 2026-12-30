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
  selectedTrack,
  timeline,
  until,
} from './frame-driven.test-kit.ts';

/** What the timeline says of the place looked at. */
export interface PlaceShown {
  /** Whose replay it says it is, `requestLeave, reza`. */
  readonly of: string;
  /** The track drawn as selected, by its name; undefined where none is. */
  readonly selected: string | undefined;
  /** The time beside its buttons, as a ruler writes one: `7 Jan, 19:44`. */
  readonly time: string;
  /** The time the ruler has over the line, the day of the label before where it says none. */
  readonly ruler: string;
}

const replayOf = /Replay(?<ran>.+?), (?:line \d+|\w+\.ista:\d+|before its first line)/u;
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
      clock: region.querySelector('[aria-label="Open Clock"]')?.textContent ?? '',
    };
  });
  const { day, clock } = dayAndClock.exec(read.clock)?.groups ?? {};
  const label = read.labels.at(-1) ?? '';
  const dated = read.labels.findLast((each) => each.includes(','));
  return {
    of: replayOf.exec(await paceLine(page))?.groups?.ran ?? '',
    selected: await selectedTrack(page),
    time: `${day}, ${clock}`,
    ruler: label.includes(',') ? label : `${dated?.split(',')[0]}, ${label}`,
  };
}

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
