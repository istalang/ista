/**
 * Where a source line is, in the page's words, said the same in every panel: its file and line,
 * and whether the lines shown may have moved since the build that runs.
 */

import type { BuildShown, Site, Viewed } from '@istalang/ista/playground';

/**
 * Whether the code is the build's in use: its lines are that build's, and its errors all there
 * are. The one reading of it, beside how the build stands (view/build/build.ts).
 */
export const isBuilt = (build: Viewed['build']): boolean =>
  build?.taken !== undefined && build.texts === 'built';

/** Whether the lines shown are of a build older than the code, so they may have moved. */
export const mayHaveMoved = ({ build }: Pick<Viewed, 'build'>): boolean =>
  build?.taken !== undefined && !isBuilt(build);

type Build = NonNullable<Viewed['build']>;
type Files = NonNullable<BuildShown['files']>;
type Packages = NonNullable<Build['project']>['packages'];

/**
 * Where the page can name files, in the order it looks: the build in use, whose lines what runs
 * names, then the project as it was last read, which is all there is before any build works. Each
 * with the packages its files are of.
 */
export const sourcesNamed = (
  build: Pick<Build, 'taken' | 'project'> | undefined,
): readonly { readonly files: Files; readonly packages: Packages | undefined }[] => [
  { files: build?.taken?.files ?? [], packages: build?.taken?.interface.packages },
  { files: build?.project?.files ?? [], packages: build?.project?.packages },
];

/** The files the page can name (`sourcesNamed`). */
const filesNamed = ({ build }: Pick<Viewed, 'build'>): Files =>
  sourcesNamed(build).flatMap(({ files }) => files);

/** The module of the file at `path`, where the page can name it. */
export const moduleShown = (
  path: string | undefined,
  viewed: Pick<Viewed, 'build'>,
): string | undefined => filesNamed(viewed).find((file) => file.path === path)?.module;

/** The file of the module `module`, where the page can name it. */
export const fileShown = (module: string, viewed: Pick<Viewed, 'build'>): string | undefined =>
  filesNamed(viewed).find((file) => file.module === module)?.path;

/** The source file of the module `module`, where the build lists its files. */
export function fileOf(module: string, build: BuildShown | undefined): string | undefined {
  return build?.files?.find((file) => file.module === module)?.path;
}

const folders = /^.*[/:]/u;

/** The name of the file at `path`, or at a document's address, without where it lies. */
export const fileName = (path: string): string => path.replace(folders, '');

/** A source line as a link names it: its file and line, or its module's name where no file is known. */
export function siteWords(site: Site, build: BuildShown | undefined): string {
  return lineWords(fileOf(site.module, build) ?? site.module, site.line);
}

/**
 * The line `site` as the words of where something stands say it: `line 9` in the program's entry
 * file, the one a person reads with no file said; its file too in any other, the person's or a
 * library's, where `line 29` alone would read as the entry's.
 */
export const stoodLineWords = (site: Site, build: Pick<Build, 'taken' | 'project'> | undefined) =>
  site.module === build?.project?.entry ? `line ${site.line}` : siteWords(site, build?.taken);

/** The line `line` of the file at `path`, as a link names it: the file by its name alone. */
export const lineWords = (path: string, line: number): string => `${fileName(path)}:${line}`;
