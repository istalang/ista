/**
 * Whether a path of the disk is a folder or lies under it, the one spelling it is asked by:
 * `ista dev`'s, of what it serves of the built page, where it writes for a page, and what its
 * project's own watch already covers.
 *
 * Both are compared as they are written, absolute and normalized: following links is the asker's
 * (project/project-edits.ts follows them first, a write going where a link leads).
 * Rejected: `relative(folder, path)` not starting with `..`, which a folder named `..cache`
 * passes and a path on another drive answers with no `..` at all.
 */

import { sep } from 'node:path';

/** Whether `path` is the folder `folder` or lies under it. */
export const isAtOrIn = (path: string, folder: string): boolean =>
  path === folder || path.startsWith(folder.endsWith(sep) ? folder : folder + sep);
