/**
 * How many annotation values a check runs (docs/spec §5.5): an annotation of a struct with no
 * fields is its type, and literal syntax is read as written, so few of the annotations the std and
 * the examples write cost a side program. Counted where the evaluator is asked, by the annotation
 * whose value is asked for, over every module of every example package, the std's they load among
 * them, each module and each annotation once.
 */

import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { inProcessSideRunner } from '../../src/cli/commands/side-runs/in-process.ts';
import { checkProgram } from '../../src/compiler/checker/wiring/program/program-checking.ts';
import { constantEvaluatorOf } from '../../src/compiler/lowering/synthesized/side-programs/constant-evaluator.ts';
import { nodesUnder } from '../../src/compiler/syntax/tree/traversal.ts';
import { isError } from '../../src/foundation/diagnostics/diagnostic.ts';
import { rootManifest } from '../../src/project/package-root.ts';
import { loadProject } from '../../src/project/project.ts';
import { findProjectSources } from '../../src/project/sources.ts';
import { longTestTimeout } from '../timeouts.ts';

const examples = fileURLToPath(new URL('../../examples', import.meta.url));

/** A folder holding copies of packages, none an example's own. */
const copies = /node_modules|vendor/u;

/** Every package of the examples, by its folder: each holding a manifest, none a dependency's copy. */
const packages = readdirSync(examples, { recursive: true, encoding: 'utf8' })
  .filter((path) => path.endsWith('package.ista') && !copies.test(path))
  .map((path) => join(examples, dirname(path)));

/** How many annotations `node` carries itself. */
function annotationsOn(node: object): number {
  return 'annotations' in node && Array.isArray(node.annotations) ? node.annotations.length : 0;
}

/**
 * A module by what tells it apart across packages: a package's own modules and its manifest are
 * named alike in each, so by their folder too; the std's and a dependency's by their names alone.
 */
function keyIn(folder: string, id: string): string {
  return id.startsWith('/pkg/') || id === rootManifest ? `${folder}${id}` : id;
}

/** The most of the annotation values written that may need a run. */
const mostRun = 0.05;

it('runs under a twentieth of the annotation values of the std and the examples', {
  timeout: 4 * longTestTimeout,
}, async () => {
  const sideRunner = await inProcessSideRunner();
  const ran = new Set<string>();
  const written = new Map<string, number>();
  for (const folder of packages) {
    const { program } = loadProject(folder, findProjectSources(folder), { sideRunner });
    const checker = checkProgram(program, {
      evaluatorOf: (...made) => {
        const evaluator = constantEvaluatorOf(sideRunner)(...made);
        return {
          evaluate: (request) => {
            if (request.owner.kind === 'annotation') {
              const { module, annotation } = request.owner;
              ran.add(`${keyIn(folder, module)}@${annotation.span.from}`);
            }
            return evaluator.evaluate(request);
          },
        };
      },
    });
    for (const [id, { tree }] of program.modules) {
      expect(checker.diagnosticsOf(id).filter(isError)).toEqual([]);
      const own = nodesUnder(tree, tree.root).reduce((sum, node) => sum + annotationsOn(node), 0);
      written.set(keyIn(folder, id), own);
    }
  }
  const all = [...written.values()].reduce((sum, own) => sum + own, 0);
  // Shown where it fails: which ran, of how many written.
  expect({ ran: [...ran], written: all }).toMatchObject({
    ran: expect.toSatisfy((keys: readonly string[]) => keys.length < mostRun * all),
  });
});
