/**
 * A plug-in with a panel at every place of the page, for the frame's tests of its places: a side
 * panel under an icon of its own, a section under Files, a tab of the bottom panel with a button
 * in its bar, a tab of the main area opened at an item, and a section that names no side panel.
 * The frame knows none of them: each is drawn by what it declares.
 */

import type { EventOf, PanelSession } from '@istalang/ista/playground';
import type { LoadPanel, PanelModule } from '../../kit/panel.ts';
import { Below, Item, Long, Lost, OwnSide, Under } from './placed-panels.test-kit.tsx';

const page = 'panel.tsx';

export const placed: EventOf<'standIn'> = {
  kind: 'standIn',
  standIn: 'places',
  host: '/pkg/places',
  package: { name: 'acme-places', version: '1.0.0' },
  summary: undefined,
  panels: [
    { id: 'own', title: 'Own side', place: { at: 'side', icon: 'box' }, page },
    { id: 'under', title: 'Under files', place: { at: 'side', under: 'files' }, page },
    { id: 'below', title: 'Below', place: { at: 'bottom' }, page },
    { id: 'item', title: 'Item', place: { at: 'main', icon: 'box' }, page },
    { id: 'lost', title: 'Lost', place: { at: 'side', under: 'nowhere' }, page },
  ],
  state: undefined,
  where: { before: 0 },
  needsPerson: false,
};

/** Another plug-in, with two sections under Files, each longer than the page. */
export const crowding: EventOf<'standIn'> = {
  ...placed,
  standIn: 'crowd',
  host: '/pkg/crowd',
  package: { name: 'acme-crowd', version: '1.0.0' },
  panels: [
    { id: 'first', title: 'First long', place: { at: 'side', under: 'files' }, page },
    { id: 'second', title: 'Second long', place: { at: 'side', under: 'files' }, page },
  ],
};

/** An item the item panel's `titleOf` throws at. */
export const tornItem = 'torn';

const modules: Readonly<Record<string, PanelModule<PanelSession>>> = {
  'places/own': {
    default: OwnSide,
    report: () => ({ count: 3, elsewhere: 0, attention: true }),
  },
  'places/under': {
    default: Under,
    report: () => ({ count: 2, elsewhere: 0, attention: false }),
  },
  'places/below': {
    default: Below,
    report: () => ({ count: 4, elsewhere: 0, attention: false }),
  },
  'places/item': {
    default: Item,
    titleOf: (item) => {
      if (item === tornItem) {
        throw new Error('the title is torn');
      }
      return `Item ${String(item)}`;
    },
  },
  'places/lost': { default: Lost },
  'crowd/first': { default: Long },
  'crowd/second': { default: Long },
};

export const loadPlaced: LoadPanel = (key) => {
  const module = modules[key];
  return module === undefined
    ? Promise.reject(new Error(`no panel ${key}`))
    : Promise.resolve(module as PanelModule<never>);
};
