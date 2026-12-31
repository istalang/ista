/**
 * What is wrong with a panel as a host module lists it (stand-in.ts): read as data, so a mistake
 * is a problem of the module's, in words, never a throw. The shapes checked are the protocol's
 * (protocol/runner/runner-told.ts `PanelListed`, panel-place.ts).
 */

import { builtInIds, framePanelIds } from '../../protocol/runner/built-in-panels.ts';
import { type PanelIcon, panelIcons } from '../../protocol/runner/panel-place.ts';

const isText = (value: unknown): value is string => typeof value === 'string';

const isIcon = (value: unknown): value is PanelIcon =>
  (panelIcons as readonly unknown[]).includes(value);

const isPagePanelId = (id: string): boolean =>
  Object.hasOwn(builtInIds, id) || Object.hasOwn(framePanelIds, id);

/** What is wrong with `value` as a panel's place, in words that follow "a panel"; none where it is one. */
function placeProblem(value: unknown): string | undefined {
  if (value === null || typeof value !== 'object') {
    return 'without a place';
  }
  const { at, icon, under } = value as Record<string, unknown>;
  if (at === 'bottom' || at === 'main') {
    return undefined;
  }
  if (at !== 'side') {
    return 'at a place the page has none of (side, bottom, main)';
  }
  if (typeof under === 'string') {
    return icon === undefined ? undefined : 'both under another and with an icon of its own';
  }
  return isIcon(icon) ? undefined : `with an icon the page has none of (${panelIcons.join(', ')})`;
}

/** What is wrong with `value` as a panel listed, in words that follow "lists a panel"; none where it is one. */
export function panelProblem(value: unknown): string | undefined {
  if (value === null || typeof value !== 'object') {
    return 'without an id, a title and a page';
  }
  const { id, title, page, place } = value as Record<string, unknown>;
  if (!(isText(id) && isText(title) && isText(page))) {
    return 'without an id, a title and a page';
  }
  // A bare id names one panel: the plug-in's own, else the page's (page/panels/panel-named.ts).
  return isPagePanelId(id) ? `by an id of the page's own, ${id}` : placeProblem(place);
}
