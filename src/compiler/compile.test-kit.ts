/**
 * Whole programs compiled and diagnosed as an app does, for the tests of every phase from the
 * checker on: the runtime runs real programs without anyone writing their instructions by hand,
 * and a test reads one module's diagnostics by its key.
 *
 * A program's checker checks of the std modules only what the program asks of them, as an app's
 * does: checking every std module up front costs seconds per worker, which only a file of hundreds
 * of programs would win back. A program compiled to text is compiled once per test file.
 */

import { definitionOf } from '../../test/main-runs.test-kit.ts';
import {
  type EncodedDefinition,
  encodeDefinition,
  requireValid,
} from '../definition/definition.ts';
import type { Definition } from '../definition/tables/index.ts';
import { isError, isProblem } from '../foundation/diagnostics/diagnostic.ts';
import { memo } from '../foundation/structures/memo/index.ts';
import { unreachable } from '../foundation/structures/unreachable.ts';
import { stdProgramOf } from './binder/bind.test-kit.ts';
import { bindProgram } from './binder/bind.ts';
import { isCycle } from './checker/rules/lifetimes/lifetimes.test-kit.ts';
import { typeKeys } from './checker/types/identity/type-keys/index.ts';
import { checkerOf, diagnose, mainOf } from './compile.ts';
import { lowerStarts } from './lowering/lower.ts';
import type { ModuleDiagnostics } from './module-diagnostics.ts';
import { optimize } from './optimizer/index.ts';
import { lines } from './parser/parse.test-kit.ts';
import type { ModuleId } from './program/module-ids.ts';
import { type Files, idOf } from './program/program.test-kit.ts';
import type { Program } from './program/program.ts';
import { nodesUnder } from './syntax/tree/traversal.ts';

/** The original `editedProgramOf` checked last, by its files' key: a test probes one at a time. */
let lastOriginal: { readonly key: string; readonly program: Program } | undefined;

/**
 * `files`, an edit of `original`, as `stdProgramOf` makes them, made as an editor makes an edit:
 * its trees keep the nodes the edit left alike (program.ts), and its checker takes over every
 * result that reads only those (check.ts `checkerOf`). `original`'s own modules are checked
 * once, until another original is asked, so a test probing many edits of one program checks each
 * edit alone.
 */
export function editedProgramOf(files: Files, original: Files): Program {
  const key = filesKey(original);
  if (lastOriginal?.key !== key) {
    const program = stdProgramOf(original);
    const checker = checkerOf(program);
    for (const name of Object.keys(original)) {
      checker.diagnosticsOf(idOf(name));
    }
    lastOriginal = { key, program };
  }
  const program = stdProgramOf(files, lastOriginal.program);
  checkerOf(program, { previous: lastOriginal.program });
  return program;
}

/** One key per set of files, whatever order their names were given in. */
function filesKey(files: Files): string {
  return JSON.stringify(Object.entries(files).sort());
}

type Reported = ModuleDiagnostics['diagnostics'][number];

/**
 * `files` beside the std, checked, for a test lowering them itself. Throws at a diagnostic
 * `refused` holds, any error unless said, naming each: a fixture that doesn't compile says so.
 */
export function checkedFiles(files: Files, refused: (diagnostic: Reported) => boolean = isError) {
  const program = stdProgramOf(files);
  const checker = checkerOf(program);
  const reported = [...diagnose(program).values()].flatMap(({ diagnostics }) =>
    diagnostics.filter(refused).map(({ code, message }) => `${code} ${message}`),
  );
  if (reported.length > 0) {
    throw new Error(`${Object.keys(files).join(', ')} doesn't compile: ${reported.join('; ')}`);
  }
  return { program, checker };
}

/** `checkedFiles`, with the entry of its `main`; throws where it has none. */
export function checkedEntry(files: Files, refused?: (diagnostic: Reported) => boolean) {
  const { program, checker } = checkedFiles(files, refused);
  const entry = mainOf(program, idOf('main')) ?? unreachable('main has no entry.');
  return { program, checker, entry };
}

const compiledPrograms = new Map<string, EncodedDefinition>();

/** `definition`, the compiler's, encoded as a deploy takes it, once validation holds it to its rules. */
function validEncoded(definition: Definition): EncodedDefinition {
  requireValid(definition);
  return encodeDefinition(definition);
}

/**
 * The encoded Definition of the program rooted at `main`, with every std module, though static
 * lifetimes rejects its cycles (design.md §7): lowering reads no verdict of the rule, so tests run
 * such programs anyway, those the rule over-rejects (docs/work/done/static-lifetimes/findings.md).
 * Throws at any other error. It can't compile through the batched primitive, which refuses a
 * program reporting any error, so it lowers here, the one compile that reads past an error.
 */
export function encodedDespiteCycles(main: string): EncodedDefinition {
  return encodedFiles({ main }, (diagnostic) => isError(diagnostic) && !isCycle(diagnostic));
}

/**
 * The encoded Definition of the program rooted at the `main` of `files`, lowered here: for files
 * the batched primitive takes none of, a library's module, keyed by its whole path
 * (`/lib/kit/api`), among them.
 */
export function encodedFiles(
  files: Files,
  refused?: (diagnostic: Reported) => boolean,
): EncodedDefinition {
  const { checker, entry } = checkedEntry(files, refused);
  return validEncoded(optimize(lowerStarts(checker, entry).definition));
}

/**
 * The encoded Definition of the program rooted at `main`, beside `others`, with every std module, as
 * a host deploys it: compiled through the batched primitive, once per test file.
 */
export function compiledEncoded(main: string, others: Files = {}): EncodedDefinition {
  return memo(compiledPrograms, filesKey({ main, ...others }), () =>
    validEncoded(definitionOf(main, others)),
  );
}

/** `compiledEncoded` of a `main` written as `source`'s lines. */
export function encodedLines(...source: readonly string[]): EncodedDefinition {
  return compiledEncoded(lines(...source));
}

/** The diagnostics of module `key` of `program`; throws when the program didn't load it. */
export function diagnosedAt(program: Program, key: string): ModuleDiagnostics {
  const result = diagnose(program).get(idOf(key));
  if (result === undefined) {
    throw new Error(`${key} was not loaded`);
  }
  return result;
}

/**
 * Numbers the identities of `module`'s names and nodes, its last first, before checking `program`
 * numbers them in its own order: a Definition must not show which was numbered first.
 */
export function numberBackwards(program: Program, module: ModuleId): void {
  const tree = program.modules.get(module)?.tree;
  const bindings = bindProgram(program);
  for (const node of tree === undefined ? [] : nodesUnder(tree, tree.root).toReversed()) {
    const entity = node.kind === 'Identifier' ? bindings.entityOf(module, node) : undefined;
    typeKeys.identityOf(entity ?? node);
  }
}

/**
 * What formatting keeps of `program`'s diagnostics: each problem by module path, code and severity,
 * in one order. Formatting moves positions, reorders imports and respells what messages spell (an
 * `or` as `|`, an alias by its target, which drops the hint naming it), never what is refused.
 */
export function problemsFormattingKeeps(program: Program) {
  return [...diagnose(program).values()]
    .flatMap(({ source, diagnostics }) =>
      diagnostics
        .filter(isProblem)
        .map(({ severity, code }) => `${source.path} ${severity} ${code}`),
    )
    .toSorted();
}
