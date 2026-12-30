/**
 * The host modules of the playground's examples, each at the address an example lists it by: the
 * runner's worker holds this table (runner.worker.ts), and a test holds each example's external
 * calls to it (examples.test.ts).
 */

/** Where each host module is held. */
export const hostAddress = {
  shop: 'site:/hosts/shop.ts',
  people: 'site:/hosts/people.ts',
} as const;

export const hosts = {
  [hostAddress.shop]: () => import('./hosts/shop.ts'),
  [hostAddress.people]: () => import('./hosts/people.ts'),
} as const;
