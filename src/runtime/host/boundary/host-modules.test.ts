/**
 * A program's host modules loaded and joined (host-modules.ts `hostsTogether`): addresses in;
 * externs, playground parts and problems out, as data. Modules are `data:` addresses, so no file
 * is read, as in a runner with no disk.
 */

import { describe, expect, it } from 'vitest';
import { textModuleAddress } from '../../../foundation/language/names/module-addresses.ts';
import { rootCopy } from '../../../foundation/language/names/package-paths.ts';
import { type HostAddress, hostsTogether } from './host-modules.ts';

/** A host module whose text is `code`, listed as `host`, of the package copy `copy`. */
function module(host: string, code: string, copy: string = rootCopy): HostAddress {
  return {
    host,
    url: textModuleAddress(code),
    path: `${host}.js`,
    copy,
  };
}

const implementing = (...keys: string[]) =>
  `export default { ${keys.map((key) => `'${key}': () => '${key}'`).join(', ')} };`;

describe("a program's host modules together", () => {
  it('implement the externs of every module, each as its module gave it', async () => {
    const { externs, playgrounds, problems } = await hostsTogether(
      [
        module('/pkg/a', implementing('/pkg/a.one()')),
        module('/pkg/b', implementing('/pkg/b.two()')),
      ],
      {},
    );
    expect(Object.keys(externs)).toEqual(['/pkg/a.one()', '/pkg/b.two()']);
    expect(Object.values(externs).map((extern) => extern())).toEqual([
      '/pkg/a.one()',
      '/pkg/b.two()',
    ]);
    expect(playgrounds).toEqual([]);
    expect(problems).toEqual([]);
  });

  it("give each module's playground export as the module gave it, by the host it is of", async () => {
    const withPart = `${implementing('/pkg/a.one()')} export const playground = { id: 'clock' };`;
    const { playgrounds, problems } = await hostsTogether(
      [module('/pkg/a', withPart), module('/pkg/b', implementing('/pkg/b.two()'))],
      {},
    );
    expect(playgrounds).toEqual([{ host: '/pkg/a', playground: { id: 'clock' } }]);
    expect(problems).toEqual([]);
  });

  it.each([
    ['throws as it loads', "throw new Error('down');", '/pkg/bad.js failed to load: Error: down'],
    [
      'exports no implementations',
      'export const other = 1;',
      '/pkg/bad.js has no default export of extern implementations.',
    ],
    [
      'exports what is no function',
      "export default { '/pkg/bad.size': 3 };",
      "/pkg/bad.js exports '/pkg/bad.size', which isn't a function.",
    ],
  ])('name a module that %s, and join the others', async (_why, code, problem) => {
    const { externs, problems } = await hostsTogether(
      [module('/pkg/bad', code), module('/pkg/a', implementing('/pkg/a.one()'))],
      {},
    );
    expect(problems).toEqual([{ kind: 'unfit', host: '/pkg/bad', problem }]);
    expect(Object.keys(externs)).toEqual(['/pkg/a.one()']);
  });

  it('name an extern two modules implement, the first listed implementing it', async () => {
    const { externs, problems } = await hostsTogether(
      [
        module('/pkg/a', "export default { '/pkg/a.one()': () => 'first' };"),
        module('/pkg/b', implementing('/pkg/b.two()')),
        module('/pkg/c', "export default { '/pkg/a.one()': () => 'second' };"),
      ],
      {},
    );
    expect(problems).toEqual([
      { kind: 'repeated', index: 2, host: '/pkg/c', other: '/pkg/a', key: '/pkg/a.one()' },
    ]);
    expect(Object.entries(externs).map(([key, extern]) => [key, extern()])).toEqual([
      ['/pkg/a.one()', 'first'],
      ['/pkg/b.two()', '/pkg/b.two()'],
    ]);
  });

  it('list the unfit modules before the externs two implement', async () => {
    const { problems } = await hostsTogether(
      [
        module('/pkg/a', implementing('/pkg/a.one()')),
        module('/pkg/c', implementing('/pkg/a.one()')),
        module('/pkg/bad', 'export default 3;'),
      ],
      {},
    );
    expect(problems.map(({ kind, host }) => [kind, host])).toEqual([
      ['unfit', '/pkg/bad'],
      ['repeated', '/pkg/c'],
    ]);
  });

  it("key a linked package's externs as the program holds them", async () => {
    const { externs, problems } = await hostsTogether(
      [module('/lib/orm/host/db', implementing('/pkg/db.open()'), '/lib/orm')],
      { '/lib/orm': { links: {} } },
    );
    expect(Object.keys(externs)).toEqual(['/lib/orm/db.open()']);
    expect(problems).toEqual([]);
  });

  it('name a module of a package the program does not hold', async () => {
    const { externs, problems } = await hostsTogether(
      [module('/lib/orm/host/db', implementing('/pkg/db.open()'), '/lib/orm')],
      {},
    );
    expect(problems).toEqual([
      {
        kind: 'unfit',
        host: '/lib/orm/host/db',
        problem: '/lib/orm/host/db.js: The program holds no package at /lib/orm.',
      },
    ]);
    expect(externs).toEqual({});
  });
});
