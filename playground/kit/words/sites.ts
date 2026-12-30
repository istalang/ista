/**
 * Where a source line is, in the page's words, said the same in every panel: its file and line,
 * and whether the lines shown may have moved since the build that runs.
 */

import type { BuildShown, Site, Viewed } from '@istalang/ista/playground';

/** Whether the lines shown are of a build older than the code, so they may have moved. */
export function mayHaveMoved({ build }: Pick<Viewed, 'build'>): boolean {
  return build !== undefined && (build.stale || build.offered !== undefined);
}

/** The source file of the module `module`, where the build lists its files. */
export function fileOf(module: string, build: BuildShown | undefined): string | undefined {
  return build?.files?.find((file) => file.module === module)?.path;
}

const folders = /^.*\//u;

/** A source line as a link names it: its file and line, or its module's name where no file is known. */
export function siteWords(site: Site, build: BuildShown | undefined): string {
  return lineWords(fileOf(site.module, build) ?? site.module, site.line);
}

/** The line `line` of the file at `path`, as a link names it: the file by its name alone. */
export const lineWords = (path: string, line: number): string =>
  `${path.replace(folders, '')}:${line}`;
