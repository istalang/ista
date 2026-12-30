/**
 * A page's program (page-program.ts): the editor's one text, built alone or among the files its example gives: its
 * package's manifest, its other modules, a library it links, whose host modules a runner is told are the library's.
 */

import { describe, expect, it } from 'vitest';
import { type Example, hostsOf } from '../examples/examples.ts';
import { pageProgram } from './page-program.ts';

const built = (page: ReturnType<typeof pageProgram>) => {
  const { build } = page.built();
  if (build.kind !== 'built') {
    throw new Error(JSON.stringify(build.diagnostics));
  }
  return build;
};

/** A package's manifest, with the library it links at `/lib/mail` where it links one. */
const manifest = (name: string, links = false) =>
  [
    `from '/std/package' import Package${links ? ', Source' : ''}`,
    '',
    'const package = Package:',
    `  name: "github.com/example/${name}"`,
    '  version: "1.0.0"',
    '  ista: "^0.1"',
    '  license: "UNLICENSED"',
    ...(links ? ['  links:', '    "/lib/mail": Source.Path(dir: "../mail")'] : []),
    '',
  ].join('\n');

const lock = [
  "from '/std/package' import Lock, Locked, Pinned",
  '',
  'const lock = Lock:',
  '  packages:',
  '    "/lib/mail": Locked:',
  '      name: "github.com/example/mail"',
  '      version: "1.0.0"',
  '      source: Pinned.Path(dir: "../mail")',
  '',
].join('\n');

const program = [
  "from '/lib/mail/send' import send",
  "from './prices' import price",
  '',
  'live async fn main() -> Int:',
  '  send("sold")',
  '  price',
  '',
].join('\n');

/** A shop on a library it links at `/lib/mail`, as a page's example gives one. */
const shop: Example = {
  id: 'shop',
  title: 'Shop',
  introduction: '',
  text: program,
  hosts: ['host:/shop.ts'],
  linked: { '/lib/mail': ['host:/mail.ts'] },
  files: {
    'package.ista': manifest('shop', true),
    'package-lock.ista': lock,
    'prices.ista': 'const price = 40\n',
    '../mail/package.ista': manifest('mail'),
    '../mail/send.ista': 'extern live fn send(text: String)\n',
  },
};

describe("a page's program", () => {
  it('builds its one text alone, where its example gives no other file', () => {
    const build = built(pageProgram('live async fn main() -> Int: 1\n'));
    expect(build.main).toBe('/pkg/main.main()');
    expect(build.diagnostics).toEqual([]);
  });

  it('builds among the files its example gives: its own modules and a library it links', () => {
    const build = built(pageProgram(shop.text, shop.files));
    expect(build.diagnostics).toEqual([]);
    expect(build.interface.externs.map(({ key }) => key)).toEqual(['/lib/mail/send.send(String)']);
    expect(Object.keys(build.interface.constants)).toEqual(['/pkg/prices.price']);
  });

  it("tells a runner whose each host module is: the program's own, or a linked package's by its mount", () => {
    const build = built(pageProgram(shop.text, shop.files));
    expect(hostsOf(shop)).toEqual([
      { host: 'host:/shop.ts', url: 'host:/shop.ts', path: 'host:/shop.ts', copy: '/pkg' },
      { host: 'host:/mail.ts', url: 'host:/mail.ts', path: 'host:/mail.ts', copy: '/lib/mail' },
    ]);
    // The copy named is one the build's interface knows, so the library's externs are bound by its names.
    expect(Object.keys(build.interface.packages)).toContain('/lib/mail');
  });

  it("lays another example's files in place of those that were, the text the editor's still", () => {
    const page = pageProgram(shop.text, shop.files);
    const before = page.checked();
    page.lay({});
    expect(page.checked()).not.toBe(before);
    const { build } = page.built();
    // The same text, its imports now leading nowhere.
    expect(build.kind).toBe('failed');
    expect(build.diagnostics.every(({ at }) => at?.path === 'main.ista')).toBe(true);
    page.lay(shop.files ?? {});
    expect(built(page).interface.externs).toHaveLength(1);
  });
});
