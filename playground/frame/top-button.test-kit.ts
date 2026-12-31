/**
 * The top bar's one button in a real browser (top-bar/header.tsx): Build, Run main or Stop,
 * whichever the build and the run make it, pressed as a person presses it.
 */

import type { Locator, Page } from 'playwright';

/** The top bar's button while it says `words`; none while it says another. */
export const topButton = (page: Page, words: 'Build' | 'Run main' | 'Stop'): Locator =>
  page.locator('header').getByRole('button', { name: words, exact: true });

/** Has the code as it stands built: nothing builds by itself. Waits until the page offers it. */
export const buildPressed = (page: Page): Promise<void> => topButton(page, 'Build').click();
