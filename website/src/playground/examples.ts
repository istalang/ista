/**
 * The examples of the site's playground (src/pages/playground.astro): each program's text, what
 * the picker says of it, and its host modules, by the address each is held at
 * (hosts.ts). examples.test.ts builds every one.
 */

import type { Example } from 'ista-playground/web/examples';
import { hostAddress } from './hosts.ts';
import leave from './programs/leave.ista?raw';
import order from './programs/order.ista?raw';
import rollout from './programs/rollout.ista?raw';
import timer from './programs/timer.ista?raw';

export const examples: readonly [Example, ...Example[]] = [
  {
    id: 'leave',
    title: 'Leave request',
    description: 'Asks a manager for days off, reminds every two days',
    text: leave,
    hosts: [hostAddress.people],
  },
  {
    id: 'order',
    title: 'Order',
    description: 'Charges a card, then waits for the delivery',
    text: order,
    hosts: [hostAddress.shop],
  },
  {
    id: 'rollout',
    title: 'Rollout',
    description: 'One region at a time, stops when a region fails',
    text: rollout,
    hosts: [],
  },
  {
    id: 'timer',
    title: 'A timer',
    description: 'Ten lines: wait, write a line, wait again',
    text: timer,
    hosts: [],
  },
];
