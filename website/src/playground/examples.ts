/**
 * The examples of the site's playground (src/pages/playground.astro): each program's text, what
 * introduces it, and its host modules, by the address each is held at
 * (hosts.ts). examples.test.ts builds every one.
 */

import type { Example } from 'ista-playground/web/examples';
import { hostAddress } from './hosts.ts';
import order from './programs/order.ista?raw';
import rollout from './programs/rollout.ista?raw';
import timer from './programs/timer.ista?raw';

export const examples: readonly [Example, ...Example[]] = [
  {
    id: 'order',
    title: 'Order',
    text: order,
    hosts: [hostAddress.shop],
  },
  {
    id: 'rollout',
    title: 'Rollout',
    text: rollout,
    hosts: [hostAddress.releases],
  },
  {
    id: 'timer',
    title: 'A timer',
    text: timer,
    hosts: [],
  },
];
