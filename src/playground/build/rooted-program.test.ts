/**
 * One program taken out of a project's (rooted-program.ts), over generated import graphs: it holds
 * what a program loaded from that module alone holds, of the whole's own trees.
 */

import fc from 'fast-check';
import { expect, it } from 'vitest';
import {
  filesImporting,
  idOf,
  importGraph,
  programOf,
} from '../../compiler/program/program.test-kit.ts';
import { programRootedAt } from './rooted-program.ts';

it('takes out of a program the program of one of its modules alone, trees and all', () => {
  fc.assert(
    fc.property(importGraph, ([, imports]) => {
      const files = filesImporting(imports);
      const whole = programOf(files, { roots: Object.keys(files) });
      for (const key of Object.keys(files)) {
        const alone = programOf(files, { roots: [key] });
        const rooted = programRootedAt(whole, idOf(key));
        expect(new Set(rooted.modules.keys())).toEqual(new Set(alone.modules.keys()));
        // One that holds no more than the whole is the whole: its checker serves both.
        expect(rooted === whole).toBe(alone.modules.size === whole.modules.size);
        for (const [id, module] of rooted.modules) {
          expect(module).toBe(whole.modules.get(id));
        }
        expect(programRootedAt(whole, idOf(key))).toBe(rooted);
      }
    }),
  );
});
