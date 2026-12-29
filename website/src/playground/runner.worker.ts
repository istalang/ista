/** The runner's worker of the site's playground, holding the examples' host modules. */

import { serveRunner } from 'ista-playground/web/runner-host';
import { hostAddress } from './examples.ts';

serveRunner({
  [hostAddress.shop]: () => import('./hosts/shop.ts'),
  [hostAddress.releases]: () => import('./hosts/releases.ts'),
});
