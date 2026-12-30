/**
 * The examples of the web shell's tests, and where their host modules and panels are held: the
 * playground's fixture project (src/playground/testing/fixture/, P1c's) with its mail host, an
 * example with a host of its own (notes-host.test-kit.ts), one that never ends, and one of two
 * modules. One module for
 * the page and the runner's worker, so both name each address the same.
 */

import fixtureProgram from '../../../src/playground/testing/fixture/main.ista?raw';
import { jobs, linkedProgram, prices } from '../../frame/code/linked-project.test-kit.ts';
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

/** The manifest of the package `name`, linking what `links` says. */
const manifest = (
  name: string,
  links: readonly string[] = [],
) => `from '/std/package' import (Package, Source)

const package = Package:
  name: "example.com/acme/${name}"
  version: "1.0.0"
  ista: "^0.1"
  license: "UNLICENSED"
${links.length === 0 ? '' : `  links:\n${links.map((link) => `    ${link}\n`).join('')}`}`;

const lock = `from '/std/package' import (Lock, Locked, Pinned)

const lock = Lock:
  packages:
    "/lib/kit": Locked:
      name: "example.com/acme/kit"
      version: "1.0.0"
      source: Pinned.Path(dir: "../kit")
`;

export const stubExamples: readonly [Example, ...Example[]] = [
  {
    id: 'mail',
    title: 'Mail',
    description: 'An example of the tests',
    text: fixtureProgram,
    hosts: [mail],
  },
  {
    id: 'notes',
    title: 'Notes',
    description: 'An example of the tests',
    text: notesProgram,
    hosts: [notes],
  },
  {
    id: 'loop',
    title: 'Loop',
    description: 'An example of the tests',
    text: loopProgram,
    hosts: [],
  },
  {
    id: 'priced',
    title: 'Priced',
    description: 'An example of the tests',
    text: pricedProgram,
    hosts: [],
    files: { 'prices.ista': 'const price = 40\nconst postage = 2\n' },
  },
  {
    id: 'linked',
    title: 'Linked',
    description: 'An example of the tests',
    text: linkedProgram,
    hosts: [],
    linked: { '/lib/kit': [] },
    files: {
      'package.ista': manifest('shop', ['"/lib/kit": Source.Path(dir: "../kit")']),
      'package-lock.ista': lock,
      'prices.ista': prices,
      '../kit/package.ista': manifest('kit'),
      '../kit/jobs.ista': jobs,
    },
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
