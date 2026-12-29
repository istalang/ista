/**
 * How a host's modules are imported, the seam a runner brings its own modules through: a page's
 * bundle holds a program's host modules itself, where no address names their source, so its
 * runner is given the import to use (playground/runner/runner.ts).
 */

/** How a module is imported by its address: the platform's own, unless a runner brings its modules. */
export type ModuleImport = (url: string) => Promise<unknown>;

/** The platform's own import of a module by its address. */
export const platformImport: ModuleImport = (url) => import(/* @vite-ignore */ url);
