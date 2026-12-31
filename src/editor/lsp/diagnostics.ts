/**
 * Diagnostics pushed to the client for every open document, after every change.
 *
 * An edit to one module can change what another reports (an importer of a renamed function), so
 * each pass publishes every open document's, not only the edited one's. A pass checks every open
 * document against a new program, so changes arriving together (a burst of keystrokes, documents
 * opened together) are published once, when they pause.
 * A pass begins by asking whether the files under the documents still stand as the program read
 * them (`Workspace.refresh`), so one a client's file watch asks for publishes what changed outside
 * the editor.
 * A closed document's diagnostics are cleared, since the client shows only what it was last sent.
 *
 * A diagnostic's related locations go out as its `relatedInformation`, each at its own module's URI
 * (locations.ts).
 *
 * A pass runs on a timer, with no request to answer for it, so whatever it throws is logged to
 * the client here or ends the server: a compiler bug while diagnosing one module, the others
 * still published, as one broken module must not leave every document's diagnostics stale; and
 * files that refuse to be asked whether they stand, that pass published by the next.
 */

import type { Connection, Diagnostic as LspDiagnostic } from 'vscode-languageserver';
import { DiagnosticSeverity } from 'vscode-languageserver';
import type { ModuleId } from '../../compiler/program/module-ids.ts';
import type { Diagnostic, Severity } from '../../foundation/diagnostics/diagnostic.ts';
import { unreachable } from '../../foundation/structures/unreachable.ts';
import type { SourceText } from '../../foundation/text/source-text.ts';
import type { Span } from '../../foundation/text/span.ts';
import { rangeOf, type ServedProject } from './locations.ts';

/** How long changes must pause before a pass runs. */
const quietMilliseconds = 50;

const severities = {
  error: DiagnosticSeverity.Error,
  warning: DiagnosticSeverity.Warning,
  hint: DiagnosticSeverity.Hint,
} as const satisfies Record<Severity, DiagnosticSeverity>;

/** What publishes the diagnostics of `workspace`'s open documents. */
interface DiagnosticsPublisher {
  /** Publishes every open document's diagnostics once changes pause. */
  readonly schedule: () => void;
  /** Clears what the client shows for a document closed now. */
  readonly clear: (module: ModuleId) => void;
  /** Drops a pass not run yet: the client is shutting the server down. */
  readonly stop: () => void;
}

export function diagnosticsPublisher(
  connection: Connection,
  { workspace, documents }: ServedProject,
): DiagnosticsPublisher {
  let pending: NodeJS.Timeout | undefined;
  /** Runs `step`, what it throws logged to the client as `doing` having failed. */
  const logged = (doing: string, step: () => void) => {
    try {
      step();
    } catch (error) {
      connection.console.error(
        `ista: ${doing} failed: ${error instanceof Error ? error.stack : String(error)}`,
      );
    }
  };
  const publish = () =>
    logged('reading the project', () => {
      workspace.refresh();
      for (const module of workspace.openModules) {
        logged(`diagnosing ${module}`, () => {
          const diagnosed = workspace.diagnosticsOf(module);
          connection.sendDiagnostics({
            uri: documents.uriOf(module),
            diagnostics:
              diagnosed?.diagnostics.map((diagnostic) =>
                lspDiagnostic({ workspace, documents }, diagnosed.source, diagnostic),
              ) ?? [],
          });
        });
      }
    });
  return {
    schedule: () => {
      clearTimeout(pending);
      pending = setTimeout(publish, quietMilliseconds);
    },
    clear: (module) => {
      connection.sendDiagnostics({ uri: documents.uriOf(module), diagnostics: [] });
    },
    stop: () => {
      clearTimeout(pending);
    },
  };
}

/** `diagnostic` of a document whose text is `source`, its related locations in their modules' text. */
function lspDiagnostic(
  { workspace, documents }: ServedProject,
  source: SourceText,
  diagnostic: Diagnostic<Span, ModuleId>,
): LspDiagnostic {
  return {
    range: rangeOf(source, diagnostic.span),
    severity: severities[diagnostic.severity],
    code: diagnostic.code,
    source: 'ista',
    message: diagnostic.message,
    relatedInformation: diagnostic.related.map(({ module, span, message }) => {
      const tree =
        workspace.treeOf(module) ??
        unreachable(`A related location stands in ${module}, which the workspace doesn't hold.`);
      return {
        location: { uri: documents.uriOf(module), range: rangeOf(tree.source, span) },
        message,
      };
    }),
  };
}
