/**
 * A program `ista build` wrote, named `<name>.live.js`: its default export is the program a host
 * starts (`@istalang/ista/live`). The module is generated JavaScript with no types of its own.
 */

declare module '*.live.js' {
  import type { LiveProgram } from '@istalang/ista/live';

  const program: LiveProgram;
  export default program;
}
