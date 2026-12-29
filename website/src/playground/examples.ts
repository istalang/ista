/**
 * The examples of the site's playground (src/pages/playground.astro): each program's text, what
 * introduces it, and its host modules, by the address the runner's worker holds each at
 * (runner.worker.ts). examples.test.ts builds every one.
 */

import type { Example } from 'ista-playground/web/examples';
import order from './programs/order.ista?raw';
import rollout from './programs/rollout.ista?raw';
import timer from './programs/timer.ista?raw';

/** Where the runner's worker holds each host module. */
export const hostAddress = {
  shop: 'site:/hosts/shop.ts',
  releases: 'site:/hosts/releases.ts',
} as const;

export const examples: readonly [Example, ...Example[]] = [
  {
    id: 'order',
    title: 'Order',
    introduction:
      'An order is charged, then its customer is told. Each is a call that may take days: the function is saved while it waits.',
    text: order,
    hosts: [hostAddress.shop],
  },
  {
    id: 'rollout',
    title: 'Rollout',
    introduction:
      'A version goes out stage by stage, an hour apart. Move the clock to see the next stage.',
    text: rollout,
    hosts: [hostAddress.releases],
  },
  {
    id: 'timer',
    title: 'A timer',
    introduction: 'Three minutes, a minute at a time, with nothing outside the program.',
    text: timer,
    hosts: [],
  },
];
