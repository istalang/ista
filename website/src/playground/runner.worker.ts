/** The runner's worker of the site's playground, holding the examples' host modules. */

import { serveRunner } from 'ista-playground/web/runner-host';
import { hosts } from './hosts.ts';

serveRunner(hosts);
