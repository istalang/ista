/**
 * How the page names a host module, wherever it does (a group of calls, a group of panels, where
 * a panel is from): by the package it is of, where it is of one, else by its path as a person
 * wrote it. One spelling, so one module has one name on a page.
 */

import type { EventOf } from '@istalang/ista/playground';

/** A host module and the package it is of, as a stand-in's event tells them. */
type Hosted = Pick<EventOf<'standIn'>, 'host'> & Partial<Pick<EventOf<'standIn'>, 'package'>>;

const scheme = /^[a-z][a-z0-9+.-]*:/u;
const leading = /^(?:\.?\/)+/u;

/** A host module by its package's name, else its path: no scheme of a bundle's, no leading `./` or `/`. */
export const hostName = ({ host, package: named }: Hosted): string =>
  named?.name ?? host.replace(scheme, '').replace(leading, '');

/** A host module by its package's name and version, else its path. */
export const hostWords = (hosted: Hosted): string =>
  hosted.package === undefined
    ? hostName(hosted)
    : `${hosted.package.name} ${hosted.package.version}`;
