/**
 * The leave program linking a library, and its context waiting in it (leave.test-kit.ts): what a
 * component test shows of a line that is a library's, told as a session tells it.
 */

import type { EventBody, EventOf } from '@istalang/ista/playground';
import { builds, waiting } from './leave.test-kit.ts';
import { dawn, site, stoodAfter, timerDue, welcomeStop } from './leave-history.test-kit.ts';

type Moment = EventOf<'moment'>;

const { taken, project } = builds.ready;

/** The library's one file, as the build lists it. */
export const jobs = { path: '../kit/jobs.ista', module: '/lib/kit/jobs' } as const;
/** Whose it is, in the page's words. */
export const KIT = 'library kit 1.2.0';

const line = 3;
const library: Moment['site'] = {
  function: '/lib/kit/jobs.work',
  module: jobs.module,
  line,
  column: 3,
  whose: 'library',
};

/** The numbers of the moments told here: the history before them ends at 4 (leave-history). */
const answered = 5;
export const awaitedInLibrary = answered + 1;
export const savedInLibrary = awaitedInLibrary + 1;

/** A moment of the context, which waits on its timer from each but its answer. */
const moment = (number: number, more: Pick<Moment, 'what' | 'site' | 'step'>): Moment => ({
  kind: 'moment',
  moment: number,
  stream: 'context:welcome',
  at: dawn,
  stood: stoodAfter(more.what.kind === 'answered' ? more.what : awaitedTimer, more.site),
  ...more,
});

const timer = { kind: 'timer', timer: 1, until: timerDue } as const;
const awaitedTimer = { kind: 'awaited', on: [timer] } as const;
const welcomeLine = 18;

/** The build with the library's file among its own, before anything ran. */
const packages = {
  ...taken.interface.packages,
  '/lib/kit': { name: 'example.com/acme/kit', version: '1.2.0', links: {} },
};
const linking: EventOf<'build'> = {
  ...builds.ready,
  project: {
    ...project,
    packages,
    files: [...project.files, { ...jobs, whose: 'library' as const }],
  },
  taken: {
    ...taken,
    interface: { ...taken.interface, packages },
    files: [...(taken.files ?? []), { ...jobs, whose: 'library' as const }],
  },
};

/** The context answered where it waited, then waiting again on a line of the library, saved there. */
export const waitingInLibrary: readonly EventBody[] = [
  ...waiting,
  linking,
  moment(answered, {
    what: { kind: 'answered', on: timer },
    site: site(welcomeLine),
    step: welcomeStop,
  }),
  moment(awaitedInLibrary, {
    what: awaitedTimer,
    site: library,
    step: welcomeStop + 2,
  }),
  moment(savedInLibrary, {
    what: { kind: 'saved', awaited: timer },
    site: library,
    step: welcomeStop + 2,
  }),
];
