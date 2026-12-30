/**
 * The examples of the web shell's tests, and where their host modules and panels are held: the
 * playground's fixture project (src/playground/testing/fixture/, P1c's) with its mail host, an
 * example with a host of its own (notes-host.test-kit.ts), one that never ends, and one of two
 * modules. One module for
 * the page and the runner's worker, so both name each address the same.
 */

import fixtureProgram from '../../../src/playground/testing/fixture/main.ista?raw';
import type { PanelModule } from '../../kit/panel.ts';
import type { Example } from '../examples/examples.ts';
import type { BundledModules } from '../held-modules.ts';

const mail = 'fixture:/host/mail.ts';
const notes = 'tests:/notes-host.test-kit.ts';

const notesProgram = `extern fn note(text: String) -> Int

live async fn main() -> Int:
  note("first")
  note("second")
`;

const pricedProgram = `from './prices' import price

live async fn main() -> Int:
  price
`;
const loopProgram = `live async fn main() -> Int:
  let rounds = 0
  while true:
    rounds += 1
  rounds
`;

export const stubExamples: readonly [Example, ...Example[]] = [
  {
    id: 'mail',
    title: 'Mail',
    introduction: 'Welcomes someone by mail.',
    text: fixtureProgram,
    hosts: [mail],
  },
  {
    id: 'notes',
    title: 'Notes',
    introduction: 'Takes two notes.',
    text: notesProgram,
    hosts: [notes],
  },
  { id: 'loop', title: 'Loop', introduction: 'Never ends.', text: loopProgram, hosts: [] },
  {
    id: 'priced',
    title: 'Priced',
    introduction: 'Reads a price of another module.',
    text: pricedProgram,
    hosts: [],
    files: { 'prices.ista': 'const price = 40\nconst postage = 2\n' },
  },
];

/** Each example's host modules, by address, for the runner's worker. */
export const stubHosts: BundledModules = {
  [mail]: () => import('../../../src/playground/testing/fixture/host/mail.ts'),
  [notes]: () => import('./notes-host.test-kit.ts'),
};

/** Each panel's module, by its page's address, for the page. */
export const stubPanels: BundledModules<PanelModule<never>> = {
  'fixture:/host/outbox-panel.ts': () =>
    import('../../../src/playground/testing/fixture/host/outbox-panel.ts'),
  'fixture:/host/held-panel.ts': () =>
    import('../../../src/playground/testing/fixture/host/held-panel.ts'),
  'tests:/notes-panel.test-kit.tsx': () => import('./notes-panel.test-kit.tsx'),
};
