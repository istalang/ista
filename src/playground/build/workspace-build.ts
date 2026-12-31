/**
 * A playground's build: the program of a language service's workspace, as its texts stand, made
 * into what a runner loads and a page reads, or the reasons there is none.
 *
 * - **The workspace is the one owner of the texts** (editor/language-service/workspace.ts): an
 *   editor's server and this build read one program, so nothing is parsed twice, and a build is of
 *   exactly what the editor shows. Whoever serves the project makes the workspace
 *   (editor/lsp/served-projects.ts, over the disk or over texts in memory).
 * - **Of the entry's program alone** (`programRootedAt`): a workspace holds every file of its
 *   project, another program's among them, whose starts and host externs are none of this one's.
 *   A project of one program is checked once for both; one of several is checked for each.
 * - **Every start, and every public constant that can be exported:** a plug-in finds what is its
 *   own in the interface by type (docs/arch/playground-plugins.md), so nothing is named.
 * - **A bare module** (codegen/build/built-module.ts): a runner loads it from its text and brings
 *   the runtime library itself.
 * - **Built to record** (docs/arch/playground.md, The record): its runs tell each statement, call
 *   and return, read with the names the build keeps beside its module (record-names.ts).
 * - What stops a build is told as diagnostics, a compile's and the build's own alike, so its
 *   reader shows one list. One the compiler places in a module has its line; one of the whole
 *   program (a start's key clashing, a constant's value that fails to write) has none.
 */

import { bareModule } from '../../codegen/build/built-module.ts';
import { clashWords, compileProgram } from '../../compiler/compile.ts';
import type { ProgramDiagnostics } from '../../compiler/module-diagnostics.ts';
import type { ModuleId } from '../../compiler/program/module-ids.ts';
import { programInterface } from '../../compiler/program-interface/program-interface.ts';
import type { ProgramInterface } from '../../definition/formats/interface.ts';
import type { SideProgramRunner } from '../../definition/run/side-programs.ts';
import type { Workspace } from '../../editor/language-service/workspace.ts';
import type { Severity } from '../../foundation/diagnostics/diagnostic.ts';
import { unreachable } from '../../foundation/structures/unreachable.ts';
import { lineMapOf } from '../../foundation/text/line-map.ts';
import { type RecordNames, recordNamesOf } from './record-names.ts';
import { programRootedAt } from './rooted-program.ts';

/** A diagnostic of a build as a page shows it: lines and columns one-based, as a trace writes them. */
export interface BuildDiagnostic {
  readonly severity: Severity;
  readonly message: string;
  /** The compiler's code of it; none for what only a build finds. */
  readonly code?: number;
  /** Where it stands; none for one of the whole program. */
  readonly at?: {
    readonly module: string;
    /** The module's file as its source names it. */
    readonly path: string;
    readonly line: number;
    readonly column: number;
    readonly endLine: number;
    readonly endColumn: number;
  };
}

/** A workspace's program built, or why it wasn't; its diagnostics either way, warnings included. */
export type WorkspaceBuild = { readonly diagnostics: readonly BuildDiagnostic[] } & (
  | {
      readonly kind: 'built';
      /** The bare module's text. */
      readonly module: string;
      readonly interface: ProgramInterface;
      /** The start key of its `main`, where it declares one. */
      readonly main: string | undefined;
      /** What reads the statement record its runs tell. */
      readonly record: RecordNames;
    }
  | { readonly kind: 'failed' }
);

/** `diagnostics` of the modules of a compilation, each with its place in lines and columns. */
function placed(diagnostics: ProgramDiagnostics): readonly BuildDiagnostic[] {
  return [...diagnostics].flatMap(([module, { source, diagnostics: found }]) => {
    const lines = lineMapOf(source);
    return found.map(({ severity, message, code, span }) => {
      const start = lines.positionAt(span.start);
      const end = lines.positionAt(span.end);
      const at = {
        module,
        path: source.path,
        line: start.line + 1,
        column: start.column + 1,
        endLine: end.line + 1,
        endColumn: end.column + 1,
      };
      return { severity, message, code, at };
    });
  });
}

/**
 * No build, for what `diagnostics` say of what names the program and is none of its modules: its
 * package's manifest, where that doesn't read.
 */
export function unbuilt(diagnostics: ProgramDiagnostics): WorkspaceBuild {
  return { kind: 'failed', diagnostics: placed(diagnostics) };
}

/**
 * `workspace`'s program as it stands, rooted at `entry`, built for a playground; its constants'
 * leaves written by a run on `sideRunner`, the one its program's constants were computed on.
 */
export function builtFromWorkspace(
  workspace: Workspace,
  entry: ModuleId,
  sideRunner: SideProgramRunner,
): WorkspaceBuild {
  const program = programRootedAt(workspace.program, entry);
  const compilation = compileProgram(program, entry, {
    describe: { constants: { named: [], everyPublic: true } },
    recording: true,
  });
  const diagnostics = placed(compilation.diagnostics);
  const failed = (messages: readonly string[]): WorkspaceBuild => ({
    kind: 'failed',
    diagnostics: [
      ...diagnostics,
      ...messages.map((message) => ({ severity: 'error', message }) as const),
    ],
  });
  switch (compilation.kind) {
    case 'compiled': {
      const { definition, described } = compilation;
      const outcome = described === undefined ? undefined : programInterface(described, sideRunner);
      if (outcome === undefined || outcome.kind === 'problems') {
        const problems = outcome?.problems ?? [];
        return failed(problems.map(({ location, message }) => `${location}: ${message}.`));
      }
      return {
        kind: 'built',
        module: bareModule(definition),
        interface: outcome.value,
        main: definition.purpose.kind === 'program' ? definition.purpose.main : undefined,
        record: recordNamesOf(definition, program),
        diagnostics,
      };
    }
    case 'failed':
      return failed([]);
    case 'clashingStarts':
      return failed(compilation.clashes.map((clash) => `The program has ${clashWords(clash)}`));
    default:
      // No start and no constant is asked for by name, so none can be missing.
      return unreachable(`A playground's build names nothing, yet was ${compilation.kind}.`);
  }
}
