/**
 * The builds `ista dev` makes of a project (project-builds.ts): one per change of what a build is
 * told by, a broken program or manifest told as a failed build, and the sources as the page
 * shows them.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempProject } from '../../../../test/project.test-kit.ts';
import { diskFiles, keptDiskFiles } from '../../../project/files/disk-files.ts';
import { lockTextOf, manifest, pathLockedOf } from '../../../project/packages/packages.test-kit.ts';
import { testSideRunner } from '../../../runtime/host/side-program.test-kit.ts';
import { entryLocation } from '../../compile-entry.ts';
import { fixtureProject } from './dev.test-kit.ts';
import { ProjectBuilds } from './project-builds.ts';

const kit = ['example.com/acme/kit', '1.0.0'] as const;
const pathLink = '"/lib/kit": Source.Path(dir: "../kit")';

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
        files: [{ path: 'main.ista', module: '/pkg/main' }, { module: '/pkg/package' }],
      },
    });
    expect(builds.files).toContain(join(cwd, 'main.ista'));
    expect(builds.root).toBe(cwd);
  });

  it("list a linked library's files among its own, each saying it is a library's, their source shown", () => {
    const root = tempProject({
      'shop/package.ista': manifest('example.com/acme/shop', '1.0.0', pathLink),
      'shop/package-lock.ista': lockTextOf([['/lib/kit', pathLockedOf(...kit, '../kit')]]),
      'shop/main.ista':
        "from '/lib/kit/api' import doubled\nlive async fn main() -> Int: doubled(1)\n",
      'kit/package.ista': manifest(...kit),
      'kit/api.ista': 'fn doubled(count: Int) -> Int: count + count\n',
    });
    const { builds } = buildsAt(join(root, 'shop'), 'main.ista');
    const build = builds.pending()?.();
    expect(build?.diagnostics).toEqual([]);
    const libraries = build?.project?.files.filter(({ library }) => library) ?? [];
    expect(libraries.map(({ module }) => module)).toEqual(['/lib/kit/api']);
    expect(
      build?.project?.files.find(({ module }) => module === '/pkg/main')?.library,
    ).toBeUndefined();
    expect(builds.source({ file: libraries[0]?.path ?? '' }).text).toContain('fn doubled');
    expect(builds.files).toContain(join(root, 'kit/api.ista'));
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
    const digests = (build: typeof first) => build?.project?.files.map(({ digest }) => digest);
    expect(digests(second)?.[0]).not.toBe(digests(first)?.[0]);
    expect(digests(second)?.[1]).toBe(digests(first)?.[1]);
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
    const { text, spans } = builds.source({ file: 'main.ista' });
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
      expect(() => builds.source({ file })).toThrow(`The program holds no source file '${file}'.`);
    }
  });
});
