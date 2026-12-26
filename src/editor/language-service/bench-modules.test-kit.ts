/**
 * The modules the language service's benchmarks time (edit.bench.ts, completion/completion.bench.ts)
 * and a workspace holding one: project test modules over the shipped std, `prelude.test.ista`, and
 * `decimal.test.ista` seven times over, its declarations renamed in each copy, the sizes
 * docs/work/done/m6-m7/incremental-checking.md budgets (246 and 2,098 lines when it was written).
 *
 * What is timed is the build (`dist/`), which Node loads itself (vitest.config.ts): the code an
 * editor runs. The sources through vitest's module runner take half as long again, every call
 * across modules going through an export getter.
 */

import { built } from '../../../test/built-modules.test-kit.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import decimalTests from '../../stdlib/decimal/decimal.test.ista';
import preludeTests from '../../stdlib/prelude/prelude.test.ista';

const { Workspace } = await built<typeof import('./workspace.ts')>(
  'editor/language-service/workspace.js',
);
const { buildProgram } = await built<typeof import('../../compiler/program/program.ts')>(
  'compiler/program/program.js',
);
const { projectModuleId } = await built<typeof import('../../compiler/program/module-ids.ts')>(
  'compiler/program/module-ids.js',
);
const { stdEnvironment } =
  await built<typeof import('../../stdlib/stdlib-loader.ts')>('stdlib/stdlib-loader.js');

/** The module a benchmark's workspace holds. */
export const benchModule = projectModuleId('main.test');

/** A workspace of one project test module, `main.test.ista`, over the shipped std. */
export function benchWorkspace() {
  return new Workspace((open, previous) =>
    buildProgram(
      {
        roots: [
          {
            id: benchModule,
            label: 'main.test.ista',
            isTest: true,
            read: () => open.get(benchModule) ?? '',
          },
        ],
        ...stdEnvironment(),
        sideRunner: testSideRunner,
      },
      previous,
    ),
  );
}

/** A top-level declaration's name, but a static function's owner. */
const declaredName = /^(?:fn|struct|enum|type|const|trait) (?<name>[A-Za-z_]\w*)\b(?!\.)/gmu;

/** How many copies of `decimal.test.ista` make the larger module. */
const decimalCopies = 7;

/** `text`'s declarations `times` over, renamed in each copy, under its imports once. */
function repeated(text: string, times: number): string {
  const lines = text.split('\n');
  const imports = lines.filter((line) => line.startsWith('from '));
  const rest = lines.filter((line) => !line.startsWith('from ')).join('\n');
  const declared = [...rest.matchAll(declaredName)]
    .map((match) => match.groups?.name ?? '')
    .filter((name, index, all) => all.indexOf(name) === index);
  const copies = Array.from({ length: times }, (_, copy) =>
    declared.reduce(
      (renamed, name) => renamed.replaceAll(new RegExp(`\\b${name}\\b`, 'gu'), `${name}${copy}`),
      rest,
    ),
  );
  return [...imports, ...copies].join('\n');
}

/** A module's text with the title its benchmarks read. */
function titled(text: string) {
  return { text, title: `a ${text.split('\n').length}-line module` };
}

export const smallModule = titled(preludeTests);
export const largeModule = titled(repeated(decimalTests, decimalCopies));

/** The first one-digit argument of a call inside a body, which an edit changes. */
const digitArgument = /(?<=^ {2}.*[(,] ?)\d(?=[,)])/mu;

/**
 * `text` with that argument another digit: an edit inside one body, of the text's own length, found
 * in the text, never quoted from it (a quoted call went when its test was rewritten, and the bench
 * failed unseen).
 */
export function editedOf(text: string): string {
  return text.replace(digitArgument, (digit) => (digit === '7' ? '8' : '7'));
}
