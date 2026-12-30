/**
 * The example picker as a browser test drives it (examples/example-picker.tsx): its button, and a
 * choice of its menu pressed, by the example's title.
 */

import type { Locator, Page } from 'playwright';

const pickerName = /^Example /u;

/** The picker's button, which names the example open. */
export const examplePicker = (page: Page): Locator =>
  page.getByRole('button', { name: pickerName });

/** Opens the picker and presses the example titled `title`, by its title's own line. */
export async function pickExample(page: Page, title: string): Promise<void> {
  await examplePicker(page).click();
  await examplePicker(page).locator('xpath=..').getByText(title, { exact: true }).last().click();
}
