/**
 * A program that loops without end, stopped as a person stops it, in a real browser: a part of
 * the frame's kit (frame-driven.test-kit.ts).
 */

import type { Page } from 'playwright';
import { paceLine, paceSays, STOPPED } from './frame-driven.test-kit.ts';
import { topButton } from './top-button.test-kit.ts';

/** What the timeline says while a line runs without reaching an await. */
const BUSY = 'Time stands still while a line runs.';

/** How a page stood through a program that loops without end, from its start to its stop. */
interface LoopStopped {
  /** Whether the page went on answering while the loop spun, or how it did not. */
  readonly page: 'answering' | 'frozen' | 'crashed';
  /** Whether the page said the program was busy for as long as a person takes to notice. */
  readonly saidBusy: boolean;
  /** Whether the page said the program was over once Stop was pressed. */
  readonly stopped: boolean;
}

/** Whether `page` answers within five seconds. */
const answers = (page: Page): Promise<LoopStopped['page']> =>
  Promise.race([
    page
      .evaluate(() => 1 + 1)
      .then(
        () => 'answering' as const,
        () => 'crashed' as const,
      ),
    new Promise<'frozen'>((resolve) => setTimeout(() => resolve('frozen'), 5000)),
  ]);

/**
 * Lets a program that loops without end, just started, spin until the page has said for
 * `noticed` seconds that it is busy, as long as a person takes to notice, then presses Stop.
 */
export async function loopStopped(page: Page, noticed = 15): Promise<LoopStopped> {
  /** Since when the page has said the program is busy, without a break; undefined while it does not. */
  let busySince: number | undefined;
  const busyFor = async () => {
    const isBusy = (await paceLine(page)).includes(BUSY);
    busySince = isBusy ? (busySince ?? Date.now()) : undefined;
    return busySince === undefined ? 0 : (Date.now() - busySince) / 1000;
  };
  const deadline = Date.now() + 4 * noticed * 1000;
  let saidBusy = false;
  while (!saidBusy && Date.now() < deadline) {
    // biome-ignore lint/performance/noAwaitInLoops: each look follows the one before.
    const stands = await answers(page);
    if (stands !== 'answering') {
      return { page: stands, saidBusy, stopped: false };
    }
    saidBusy = (await busyFor().catch(() => 0)) >= noticed;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  const stop = topButton(page, 'Stop');
  const stopped = await stop
    .click({ timeout: 10_000 })
    .then(() => paceSays(page, STOPPED))
    .then(
      () => true,
      () => false,
    );
  return { page: await answers(page), saidBusy, stopped };
}
