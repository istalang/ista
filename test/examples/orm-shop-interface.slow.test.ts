/**
 * The shop's interface as a playground builds it: every public constant exported with none named,
 * its `schema` among them, whose columns hold `Json` defaults, for a plug-in to find by type.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { ista } from '../../src/cli/cli.test-kit.ts';
import { interfaceFormat } from '../../src/definition/formats/interface.ts';
import { tempProject } from '../project.test-kit.ts';
import { longTestTimeout } from '../timeouts.ts';

const shop = fileURLToPath(new URL('../../examples/orm/shop', import.meta.url));

it("holds the shop's schema constant, no constant named", {
  timeout: longTestTimeout,
}, async () => {
  const out = tempProject({});
  const file = join(out, 'interface.json');
  const run = await ista(
    shop,
    'build',
    'main',
    '--out',
    join(out, 'shop.mjs'),
    '--interface',
    file,
    '--public-consts',
  );
  expect(run).toMatchObject({ code: 0, err: '' });
  const { constants } = interfaceFormat.read(readFileSync(file, 'utf8'));
  expect(constants['/pkg/schema.schema']).toMatchObject({
    type: { kind: 'named', name: '/lib/orm/schema/table.Schema' },
    value: {
      tables: [
        { shape: { name: 'customers' } },
        { shape: { name: 'products' } },
        { shape: { name: 'orders' } },
        { shape: { name: 'order_lines' } },
      ],
    },
  });
  expect(Object.keys(constants)).toContain('/lib/orm/sql/catalogs.sqliteCatalog');
});
