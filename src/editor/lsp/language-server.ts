/**
 * The `@istalang/ista/language-server` entry: what an app that is no `ista lsp` serves the
 * language with, a page in a browser among them. It makes the projects itself, over the files it
 * holds and its side runner, so it keeps their workspaces, whose texts and checked program a
 * build of what the editor shows is made from:
 *
 *     const projects = servedProjects('/play', { files: memoryFiles(texts), sideRunner });
 *     serveLanguage(connection, () => projects);
 *
 * It names units of three modules, so it is a barrel, the one form a package entry of several
 * modules takes; nothing inside the package imports through it. None of what it reaches imports a
 * Node built-in (memory-server.test.ts).
 */

export { memoryFiles } from '../../project/files/memory-files.ts';
export type { ServedProject } from './locations.ts';
export { type ServedProjects, servedProjects } from './served-projects.ts';
export { type DocumentsHeard, serveLanguage } from './server.ts';
