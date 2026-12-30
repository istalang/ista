/**
 * The example picker as a browser test drives it (examples/example-picker.tsx): its button, its
 * menu, and a choice of it pressed, by the example's title.
 */

import type { Locator, Page } from 'playwright';

const pickerName = /^Example /u;

/** The picker's button, which names the example open. */
export const examplePicker = (page: Page): Locator =>
  page.getByRole('button', { name: pickerName });

/** The picker's menu, while it is open: named by its button. */
export const exampleMenu = (page: Page): Locator => page.getByRole('menu', { name: pickerName });

/** Opens the picker and presses the example titled `title`. */
export async function pickExample(page: Page, title: string): Promise<void> {
  await examplePicker(page).click();
  await exampleMenu(page).getByRole('menuitem', { name: title, exact: true }).click();
}
