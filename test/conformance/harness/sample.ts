/**
 * A stable sample of the conformance tree, for what costs too much to run over every file of it and
 * holds of each file alone: a quarter of a group's files, one at least, the first by the SHA-256 of
 * their names, so the sample stays put as files come and go, and every group keeps one.
 *
 * - The sweep formats a sample of each chapter's whole programs (../../sweep/checks/formatting.ts).
 * - Editor sweeps serve a project of each chapter's sample, with every file of the tree it imports
 *   (src/editor/lsp/corpus-client.test-kit.ts): a server over the whole tree checks every module of
 *   it per sweep.
 * - The checker's and parser's edit sweeps edit each chapter's sample (`sampledByChapter`), each
 *   file a property's runs of its own.
 * - `ista fmt` formats a copy of the sample with what it imports (`sampledWithImports`), and the
 *   isolation sweep diagnoses the sample inside a project of the whole tree.
 * - Diagnosing a module alone reports what diagnosing its program does, over each chapter's sample
 *   (src/compiler/compile.test.ts); a name cut short is reported by the parser alone, over a
 *   sample of the corpus's cuts (src/compiler/checker/cut-names.sweep.test.ts).
 * - A day's run builds each chapter's sample of the programs holding a mistake
 *   (src/compiler/compiled-by-use.sweep.test.ts), and a smaller one of them as dependencies
 *   (src/project/packages/dependency-checks.sweep.test.ts).
 * - A check that holds of each site of the corpus alone (a member access, a call, a literal) goes
 *   over the sites its name's hash picks by day and over every site by night (`sweptByNight`):
 *   nothing is drawn at random and no site's pick depends on another, so a site that fails fails
 *   every run taking it, and is fixed or named there.
 * - The combination engine's quick tier samples its context runs and equivalence sets, at the share
 *   its table states (../combinations/generators.ts).
 */

import { join } from 'node:path';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { compareOrdered } from '../../../src/foundation/language/values/order.ts';
import { memo } from '../../../src/foundation/structures/memo/index.ts';
import { moduleIdIn } from '../../../src/project/file-loader.test-kit.ts';
import { diskFiles } from '../../../src/project/files/disk-files.ts';
import { loadProject } from '../../../src/project/project.ts';
import { testSideRunner } from '../../../src/runtime/host/side-program.test-kit.ts';
import { isNightly } from '../../nightly.ts';
import { type ConformanceFile, chapterOf, conformanceDirectory, conformanceFiles } from './tree.ts';

/** One in how many of a group's files a sample takes (the banner), unless its caller says. */
const sampledOneIn = 4;

const samples = new WeakMap<readonly string[], Map<number, ReadonlySet<string>>>();

/**
 * Of `names`, a group's, the sample (the banner): one in `oneIn` of them, one at least, taken once
 * however often it is asked.
 */
export function sampleOf(names: readonly string[], oneIn = sampledOneIn): ReadonlySet<string> {
  return memo(
    memo(samples, names, () => new Map()),
    oneIn,
    () => firstByHash(names, oneIn),
  );
}

/**
 * `items`, which a check holds of each alone, in the pieces a run goes over (the banner): by day
 * one piece, the items whose own name's hash picks them, one in `oneIn` or so; by night every
 * item, in pieces of a day's size, so a night's test costs what a day's does and keeps its limit.
 * An item is picked by its name alone, so adding a file to the corpus adds its own sites to the
 * day's piece and moves no other in or out.
 */
export function sweptByNight<Item>(
  items: readonly Item[],
  nameOf: (item: Item) => string,
  oneIn: number,
  nightly = isNightly,
): readonly (readonly Item[])[] {
  const picked = (item: Item) =>
    Number.parseInt(hashOf(nameOf(item)).slice(0, 8), 16) % oneIn === 0;
  const byDay = items.filter(picked);
  if (byDay.length === 0 && items.length > 0) {
    throw new Error(
      `No item of ${items.length} is picked one in ${oneIn}: a day would check nothing.`,
    );
  }
  if (!nightly) {
    return [byDay];
  }
  const rest = items.filter((item) => !picked(item));
  const pieces = Math.max(1, Math.ceil(rest.length / Math.max(1, byDay.length)));
  return [
    byDay,
    ...Array.from({ length: pieces }, (_, at) => rest.filter((__, index) => index % pieces === at)),
  ];
}

/** Of `names`, the first by hash, one in `oneIn` of them. */
function firstByHash(names: readonly string[], oneIn: number): ReadonlySet<string> {
  const byHash = names
    .map((name) => ({ name, hash: hashOf(name) }))
    .toSorted((first, second) => compareOrdered(first.hash, second.hash));
  return new Set(byHash.slice(0, Math.ceil(byHash.length / oneIn)).map(({ name }) => name));
}

/** `text`'s SHA-256, in hex. */
function hashOf(text: string): string {
  return bytesToHex(sha256(utf8ToBytes(text)));
}

/** Of `files`, the tree's, each chapter's sample (`sampleOf`), in their order. */
export function sampledByChapter<File extends { readonly name: string }>(
  files: readonly File[],
  oneIn?: number,
): readonly File[] {
  const sampled = new Set(
    [...Map.groupBy(files, ({ name }) => chapterOf(name)).values()].flatMap((chapterFiles) => [
      ...sampleOf(
        chapterFiles.map(({ name }) => name),
        oneIn,
      ),
    ]),
  );
  return files.filter(({ name }) => sampled.has(name));
}

let withImports: readonly ConformanceFile[] | undefined;

/**
 * Each chapter's sample of the tree's files and every file of the tree they import, in path order:
 * a project of its own that loads as the whole tree loads those files.
 */
export function sampledWithImports(): readonly ConformanceFile[] {
  withImports ??= importedBy(sampledByChapter(conformanceFiles));
  return withImports;
}

/** The tree's files that loading `roots` as a project loads, in path order. */
function importedBy(roots: readonly ConformanceFile[]): readonly ConformanceFile[] {
  const { program } = loadProject(
    conformanceDirectory,
    roots.map(({ name }) => join(conformanceDirectory, name)),
    { files: diskFiles, sideRunner: testSideRunner },
  );
  return conformanceFiles.filter(({ name }) =>
    program.modules.has(moduleIdIn(join(conformanceDirectory, name), conformanceDirectory)),
  );
}
