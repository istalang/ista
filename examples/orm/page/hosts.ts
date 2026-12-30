/**
 * The host modules of the page's example, each at the address it lists it by: the runner's worker holds this table
 * (runner.worker.ts), and a test runs the example on it (shop-example.slow.test.ts).
 */

import { address } from './shop-example.ts';

export const hosts = {
  [address.host]: () => import('../library/host/sqlite-wasm/playground.ts'),
} as const;
