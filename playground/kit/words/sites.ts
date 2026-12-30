/**
 * Where a source line is, in the page's words, said the same in every panel: its file and line,
 * and whether the lines shown may have moved since the build that runs.
 */

import type { BuildShown, Site, Viewed } from '@istalang/ista/playground';

/** Whether the lines shown are of a build older than the code, so they may have moved. */
export function mayHaveMoved({ build }: Pick<Viewed, 'build'>): boolean {
  return build !== undefined && (build.stale || build.offered !== undefined);
}

/**
 * The files the page can name: those of the build in use, and those a build's errors are in, which
 * are all there is before any build works.
 */
function filesNamed({
  build,
}: Pick<Viewed, 'build'>): readonly { readonly path: string; readonly module: string }[] {
  const inErrors = (build?.diagnostics ?? []).flatMap(({ at }) => (at === undefined ? [] : [at]));
  return [...(build?.taken?.files ?? []), ...inErrors];
}

/** The module of the file at `path`, where the page can name it. */
export const moduleShown = (
  path: string | undefined,
  viewed: Pick<Viewed, 'build'>,
): string | undefined => filesNamed(viewed).find((file) => file.path === path)?.module;

/** The file of the module `module`, where the page can name it: an error's own before a build works. */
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

/** The line `line` of the file at `path`, as a link names it: the file by its name alone. */
export const lineWords = (path: string, line: number): string => `${fileName(path)}:${line}`;
