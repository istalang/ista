/** The runner's worker of the web shell's test page, holding the test examples' host modules. */

import { serveRunner } from '../runner-host.ts';
import { stubHosts } from './stub-examples.test-kit.ts';

serveRunner(stubHosts);
