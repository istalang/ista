/**
 * A page's program (page-program.ts): the editor's one text, built alone or among the files its example gives: its
 * package's manifest, its other modules, a library it links, whose host modules a runner is told are the library's.
 */

import { isOfLibrary } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { projectModule } from '../../editor/breakpoints/project-breakpoints.ts';
import { type Example, hostsOf } from '../examples/examples.ts';
import { exampleBuild, pageProgram } from './page-program.ts';
import { programPath, projectAddresses } from './workspace-document.ts';

const built = (build: ReturnType<typeof exampleBuild> | undefined) => {
  if (build?.kind !== 'built') {
    throw new Error(JSON.stringify(build?.diagnostics));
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
  description: 'A shop over a database of the browser’s',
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
    const build = built(pageProgram('live async fn main() -> Int: 1\n').pending([])?.());
    expect(build.main).toBe(`${projectModule(programPath)}.main()`);
    expect(build.diagnostics).toEqual([]);
  });

  it('builds among the files its example gives: its own modules and a library it links', () => {
    const build = built(exampleBuild(shop));
    expect(build.diagnostics).toEqual([]);
    expect(build.interface.externs.map(({ key }) => key)).toEqual(['/lib/mail/send.send(String)']);
    expect(Object.keys(build.interface.constants)).toEqual(['/pkg/prices.price']);
  });

  it("tells a runner whose each host module is: the program's own, or a linked package's by its mount", () => {
    const build = built(exampleBuild(shop));
    expect(build.hosts).toEqual(hostsOf(shop));
    expect(build.hosts).toEqual([
      { host: 'host:/shop.ts', url: 'host:/shop.ts', path: 'host:/shop.ts', copy: '/pkg' },
      { host: 'host:/mail.ts', url: 'host:/mail.ts', path: 'host:/mail.ts', copy: '/lib/mail' },
    ]);
    // The copy named is one the build's interface knows, so the library's externs are bound by its names.
    expect(Object.keys(build.interface.packages)).toContain('/lib/mail');
  });

  it("lays another example's files in place of those that were, the text the editor's still", () => {
    const page = pageProgram(shop.text, shop.files);
    built(page.pending([])?.());
    page.lay({});
    const build = page.pending([])?.();
    // The same text, its imports now leading nowhere.
    expect(build?.kind).toBe('failed');
    expect(build?.diagnostics.every(({ at }) => at?.path === 'main.ista')).toBe(true);
    page.lay(shop.files ?? {});
    expect(built(page.pending([])?.()).interface.externs).toHaveLength(1);
  });

  it('lists every module of the project as a file of the build, and shows the source of each', () => {
    const page = pageProgram(shop.text, shop.files);
    const build = built(page.pending(hostsOf(shop), shop.id)?.());
    const paths = build.project?.files.map(({ path }) => path) ?? [];
    // Its manifests among them: one changed is another build. The std's by their documents.
    const isStd = (path: string) => path.startsWith('std:');
    expect(paths.filter(isStd)).toContain('std:prelude.ista');
    expect(paths.filter((path) => !isStd(path))).toEqual([
      '../mail/send.ista',
      'main.ista',
      'package-lock.ista',
      'package.ista',
      'prices.ista',
    ]);
    for (const { path, text } of build.project?.files ?? []) {
      expect(text.length).toBeGreaterThan(0);
      expect(page.source({ file: path, of: 'inUse' }).text).toBe(text);
    }
    expect(page.source({ file: 'prices.ista', of: 'inUse' }).text).toBe('const price = 40\n');
    // A page names the module of a file by its path alone, whatever is built.
    for (const { path, module } of build.project?.files ?? []) {
      expect(isOfLibrary(module) || projectModule(path) === module).toBe(true);
    }
    expect(page.source({ file: '../mail/send.ista', of: 'inUse' }).text).toContain(
      'extern live fn send',
    );
    expect(() => page.source({ file: 'other.ista', of: 'inUse' })).toThrow('holds no source file');
  });

  it('reads the same texts once a library’s file is opened as it stands, however a page came to it', () => {
    const page = pageProgram(shop.text, shop.files);
    const hosts = hostsOf(shop);
    const build = built(page.pending(hosts, shop.id)?.());
    // As the language server takes a document the editor opened (lsp/server.ts).
    const opened = projectAddresses.documentOf('../mail/send.ista');
    const { workspace, documents } = page.projects.of(opened);
    workspace.write(documents.moduleOf(opened), 'extern live fn send(text: String)\n');
    expect(page.texts(hosts, shop.id).told).toBe(build.told);
    expect(page.pending(hosts, shop.id)).toBeUndefined();
    workspace.write(documents.moduleOf(opened), 'extern live fn send(text: String) \n');
    expect(page.texts(hosts, shop.id).told).not.toBe(build.told);
  });

  it('makes no build alike the last, and one again for another example or other files', () => {
    const page = pageProgram(shop.text, shop.files);
    const first = built(page.pending(hostsOf(shop), shop.id)?.());
    expect(page.pending(hostsOf(shop), shop.id)).toBeUndefined();
    expect(page.pending(hostsOf(shop), 'another')?.()?.project).toEqual(first.project);
    page.lay({ ...shop.files, 'prices.ista': 'const price = 41\n' });
    const second = built(page.pending(hostsOf(shop), 'another')?.());
    const texts = (build: typeof first) => build.project?.files.map(({ text }) => text) ?? [];
    expect(texts(second).filter((text, at) => text !== texts(first)[at])).toHaveLength(1);
  });
});
