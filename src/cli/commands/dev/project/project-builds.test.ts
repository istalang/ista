/**
 * The builds `ista dev` makes of a project (project-builds.ts): one per change of what a
 * build is told by, a broken program or manifest told as a failed build, and the sources as the
 * page shows them.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { settledProject, settledUnder, tempProject } from '../../../../../test/project.test-kit.ts';
import { diskFiles, keptDiskFiles } from '../../../../project/files/disk-files.ts';
import { manifest, manifestWith } from '../../../../project/packages/package-texts.test-kit.ts';
import { shopLinkingKit } from '../../../../project/packages/packages.test-kit.ts';
import { testSideRunner } from '../../../../runtime/host/side-program.test-kit.ts';
import { entryLocation } from '../../../compile-entry.ts';
import { fixtureProject } from '../dev.test-kit.ts';
import { ProjectBuilds } from './project-builds.ts';

/** The builds of the fixture project's `main`, and a way to rewrite a file of it. */
function fixtureBuilds(entry?: string) {
  return buildsAt(fixtureProject(), entry);
}

/** The builds of the program `entry` names in the project at `cwd`, and a way to rewrite a file of it. */
function buildsAt(cwd: string, entry?: string) {
  const located = entryLocation({ cwd, files: diskFiles }, entry, testSideRunner);
  if (located.kind !== 'located') {
    throw new Error(`The fixture names no program: ${located.kind}.`);
  }
  const rewrite = (file: string, change: (text: string) => string) =>
    writeFileSync(join(cwd, file), change(readFileSync(join(cwd, file), 'utf8')));
  const builds = new ProjectBuilds({ cwd, entry, located }, keptDiskFiles, testSideRunner);
  return { cwd, builds, rewrite };
}

/** A program of the shop calling its kit's `doubled`. */
const doubling = "from '/lib/kit/api' import doubled\nlive async fn main() -> Int: doubled(1)\n";

describe("a project's builds", () => {
  it('are of its program with its listed hosts, each source file named with its module', () => {
    const { cwd, builds } = fixtureBuilds();
    const build = builds.pending()?.();
    expect(build).toMatchObject({
      kind: 'built',
      main: '/pkg/main.main()',
      hosts: [{ host: '/pkg/host/mail.ts', path: join(cwd, 'host/mail.ts') }],
      project: {
        entry: '/pkg/main',
        files: expect.arrayContaining([
          expect.objectContaining({ path: 'main.ista', module: '/pkg/main' }),
          expect.objectContaining({ path: 'package.ista', module: '/pkg/package' }),
        ]),
      },
    });
    expect(builds.paths).toContain(join(cwd, 'main.ista'));
    expect(builds.root).toBe(cwd);
  });

  it("list a linked library's files and the std's among its own, their source shown", () => {
    const root = tempProject(shopLinkingKit(doubling));
    const { builds } = buildsAt(join(root, 'shop'), 'main.ista');
    const build = builds.pending()?.();
    expect(build?.diagnostics).toEqual([]);
    const textOf = (module: string) => {
      const file = build?.project?.files.find((each) => each.module === module)?.path ?? '';
      return builds.source({ file, of: 'inUse' }).text;
    };
    expect(textOf('/pkg/main')).toContain('doubled');
    expect(textOf('/lib/kit/api')).toContain('fn doubled');
    expect(textOf('/std/prelude')).toContain('Array');
    expect(builds.paths).toContain(join(root, 'kit/api.ista'));
  });

  it('find a module added to a linked library while they run, with nothing told of it', () => {
    // Long settled, so what the builds keep of the disk is kept until a stamp says otherwise.
    const root = settledProject(shopLinkingKit(doubling));
    const { builds } = buildsAt(join(root, 'shop'), 'main.ista');
    expect(builds.pending()?.()?.kind).toBe('built');
    expect(builds.pending()).toBeUndefined();
    settledUnder(root, 'kit/jobs.ista', 'fn tripled(count: Int) -> Int: count * 3\n');
    settledUnder(
      root,
      'shop/main.ista',
      "from '/lib/kit/jobs' import tripled\nlive async fn main() -> Int: tripled(1)\n",
    );
    const build = builds.pending()?.();
    expect(build?.diagnostics).toEqual([]);
    expect(build?.project?.files.map(({ module }) => module)).toContain('/lib/kit/jobs');
  });

  it("find a host in a linked library again once the library's broken manifest is mended", () => {
    const kitManifest = manifest('example.com/acme/kit', '1.0.0');
    const root = settledProject({
      ...shopLinkingKit(doubling),
      'shop/package.ista': manifestWith(
        'example.com/acme/shop',
        '1.0.0',
        '  links:',
        '    "/lib/kit": Source.Path(dir: "../kit")',
        '  programs:',
        '    "main": Program:',
        '      main: "/pkg/main"',
        '      hosts: ["/lib/kit/host.js"]',
      ),
      'kit/host.js': 'export {}\n',
    });
    const { builds } = buildsAt(join(root, 'shop'));
    expect(builds.pending()?.()).toMatchObject({
      kind: 'built',
      hosts: [{ host: '/lib/kit/host.js' }],
    });
    settledUnder(root, 'kit/package.ista', 'const package = 1\n');
    expect(builds.pending()?.()?.kind).toBe('failed');
    settledUnder(root, 'kit/package.ista', kitManifest);
    expect(builds.pending()?.()).toMatchObject({
      kind: 'built',
      hosts: [{ host: '/lib/kit/host.js' }],
    });
  });

  it('are made again once a file changed on disk, and not while every file stands', () => {
    const root = settledProject(shopLinkingKit(doubling));
    const { builds } = buildsAt(join(root, 'shop'), 'main.ista');
    const first = builds.pending()?.();
    expect(builds.pending()).toBeUndefined();
    // As long as the text before: only its stamp tells.
    settledUnder(root, 'kit/api.ista', 'fn doubled(count: Int) -> Int: count * 2 + 0\n');
    const second = builds.pending()?.();
    expect(second?.kind).toBe('built');
    expect(second?.told).not.toBe(first?.told);
  });

  it('are made again only once a source or the list of hosts moved', () => {
    const { builds, rewrite } = fixtureBuilds();
    const first = builds.pending()?.();
    expect(builds.pending()?.()).toBeUndefined();
    rewrite('host/mail.ts', (text) => `${text}\n// edited\n`);
    expect(builds.pending()?.()).toBeUndefined();
    rewrite('main.ista', (text) => text.replace('id + sent()', 'id + sent() + 40'));
    const second = builds.pending()?.();
    expect(second?.kind).toBe('built');
    const texts = (build: typeof first) => build?.project?.files.map(({ text }) => text);
    expect(texts(second)?.[0]).not.toBe(texts(first)?.[0]);
    expect(texts(second)?.[1]).toBe(texts(first)?.[1]);
    rewrite('package.ista', (text) => text.replace('["/pkg/host/mail.ts"]', '[]'));
    expect(builds.pending()?.()).toMatchObject({ kind: 'built', hosts: [] });
  });

  it('tell a program that does not check as a failed build, placed, and go on from its fix', () => {
    const { builds, rewrite } = fixtureBuilds();
    builds.pending()?.();
    rewrite('main.ista', (text) => text.replace('id + sent()', 'id + missing'));
    expect(builds.pending()?.()).toMatchObject({
      kind: 'failed',
      diagnostics: [{ severity: 'error', at: { path: 'main.ista', line: 25 } }],
    });
    rewrite('main.ista', (text) => text.replace('id + missing', 'id + sent()'));
    expect(builds.pending()?.()?.kind).toBe('built');
  });

  it('tell a manifest that lists a host that is no file, or does not read, as a failed build', () => {
    const { builds, rewrite } = fixtureBuilds();
    builds.pending()?.();
    rewrite('package.ista', (text) => text.replace('mail.ts', 'post.ts'));
    const unlisted = builds.pending()?.();
    expect(unlisted?.kind).toBe('failed');
    expect(unlisted?.diagnostics.map(({ message }) => message).join()).toContain('post.ts');
    rewrite('package.ista', (text) => text.replace('version: "1.0.0"', 'version: 1'));
    const unread = builds.pending()?.();
    expect(unread).toMatchObject({ kind: 'failed' });
    expect(unread?.diagnostics).toContainEqual(
      expect.objectContaining({
        severity: 'error',
        at: expect.objectContaining({ path: 'package.ista', line: 4 }),
      }),
    );
    rewrite('package.ista', (text) =>
      text.replace('version: 1', 'version: "1.0.0"').replace('post.ts', 'mail.ts'),
    );
    expect(builds.pending()?.()).toMatchObject({
      kind: 'built',
      hosts: [{ host: '/pkg/host/mail.ts' }],
    });
  });

  it('build a program named by its file, which lists no host', () => {
    const { builds } = fixtureBuilds('main.ista');
    expect(builds.pending()?.()).toMatchObject({ kind: 'built', hosts: [] });
  });
});

describe('a source of the last build', () => {
  it('is read by the path the build names it, with its spans as an editor colours it', () => {
    const { cwd, builds } = fixtureBuilds();
    builds.pending()?.();
    const { text, spans } = builds.source({ file: 'main.ista', of: 'inUse' });
    expect(text).toBe(readFileSync(join(cwd, 'main.ista'), 'utf8'));
    const coloured = spans.map(({ start, end, token }) => [text.slice(start, end), token]);
    expect(coloured).toContainEqual(['struct', 'keyword']);
    expect(coloured).toContainEqual(['"Welcome"', 'string']);
    expect(
      spans.every(
        ({ start, end }, index) => start < end && end <= (spans[index + 1]?.start ?? end),
      ),
    ).toBe(true);
  });

  it('is refused for a file the build holds none of, whatever the disk does', () => {
    const { builds } = fixtureBuilds();
    builds.pending()?.();
    for (const file of ['host/mail.ts', '../fixture/main.ista', '/etc/passwd', 'other.ista']) {
      expect(() => builds.source({ file, of: 'inUse' })).toThrow(
        `The program holds no source file '${file}'.`,
      );
    }
  });
});
