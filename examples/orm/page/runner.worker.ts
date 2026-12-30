/** The runner's worker of the ORM's page, holding the library's host module for a page. */

import { serveRunner } from 'ista-playground/web/runner-host';
import { hosts } from './hosts.ts';

serveRunner(hosts);
