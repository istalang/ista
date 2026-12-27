/**
 * A workspace kept open computes, after any sequence of edits, what a fresh check of the same texts
 * computes: each constant's value and every diagnostic. Constants share what their calls lower
 * (lowering/tables/kept/snapshot-lowering.ts), so a value standing on a lowering another constant
 * made must go when any declaration that lowering read changes, moves to another module or goes.
 */

import fc from 'fast-check';
import { expect, it } from 'vitest';
import { longTestTimeout } from '../../../../../../test/timeouts.ts';
import { testSideRunner } from '../../../../../runtime/host/side-program.test-kit.ts';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { checkerOf, diagnose } from '../../../../compile.ts';
import { programModule } from '../../../../program/modules.ts';
import { idOf } from '../../../../program/program.test-kit.ts';
import type { Program } from '../../../../program/program.ts';
import { topLevelConstant } from '../../../../syntax/statements/top-level-constants.ts';
import { dataOf } from '../../../surface/declared/constants/constant-data.ts';
import { build, names } from './constants-sharing-edits.test-kit.ts';

/** One runner for every program: a checker takes over only from one whose constants ran alike. */
const runner = { run: testSideRunner.run };

const roots = ['main', 'other'];

/** `files` checked, taking over `previous`'s results: each root's constants and all diagnostics. */
function checked(files: Readonly<Record<string, string>>, previous?: Program) {
  const program = stdProgramOf(files, previous, roots, runner);
  const checker = checkerOf(program, { previous });
  const values = roots.flatMap((root) => {
    const module = idOf(root);
    const { tree } = programModule(program, module);
    return [...(files[root] ?? '').matchAll(/^const (?<name>\w+)/gmu)].map((match) => {
      const { name = '' } = match.groups ?? {};
      const declared = topLevelConstant(tree, name);
      const form = declared && checker.constantNamed(module, declared.name)?.form;
      return [`${root}.${name}`, form && dataOf(form, checker)];
    });
  });
  const diagnostics = [...diagnose(program).values()]
    .flatMap((each) => each.diagnostics)
    .map(({ code, message, span }) => `${code} ${message} @${span.start}`)
    .sort();
  return { program, found: { values, diagnostics } };
}

it('has no mistake and a value for every constant before any edit', () => {
  const { found } = checked(build(() => false));
  expect(found.diagnostics).toEqual([]);
  expect(found.values.filter(([, value]) => value === undefined)).toEqual([]);
});

it('computes after each edit what a fresh check computes', { timeout: longTestTimeout }, () => {
  fc.assert(
    fc.property(fc.array(fc.constantFrom(...names), { minLength: 6, maxLength: 12 }), (edits) => {
      const on = new Set<string>();
      let previous = checked(build(() => false)).program;
      for (const edit of edits) {
        if (!on.delete(edit)) {
          on.add(edit);
        }
        const files = build((name) => on.has(name));
        const kept = checked(files, previous);
        expect(kept.found).toEqual(checked(files).found);
        previous = kept.program;
      }
    }),
    { numRuns: 8 },
  );
});
