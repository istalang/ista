/**
 * Where things are, in LSP's terms: documents by URI, and ranges by line and character.
 *
 * A module's id is its canonical path (module-ids.ts), so a document's URI and a module's id are
 * read into each other through the project's root (`projectDocuments`): a file's URI is its path,
 * which names the module the way the file loader does. A std module's document is `std:json.ista`:
 * an editor tells a document's language by its URI's extension before it reads anything else (VS
 * Code shows a definition's preview by it). A client may spell a file's URI differently (VS Code
 * escapes characters Node's file URLs keep), so a file URI is read back through its path. URIs are
 * read and written through the platform's `URL`, with no Node built-in. Any
 * other document (an unsaved buffer) is a module no path names, identified by its URI. LSP counts
 * characters in UTF-16 code units by default, as the toolchain's offsets do, so a position is a
 * line map's line and column.
 */

import { normalize } from 'pathe';
import type { Location, Position, Range, TextDocumentPositionParams } from 'vscode-languageserver';
import {
  type ModuleId,
  stdModuleId,
  stdNameOf,
  unnamedModuleId,
} from '../../compiler/program/module-ids.ts';
import { programModule } from '../../compiler/program/modules.ts';
import type { Program } from '../../compiler/program/program.ts';
import { type AnchoredSpan, spanIn } from '../../compiler/syntax/tree/positions.ts';
import { stdDocumentOf, stdExtension } from '../../foundation/language/well-known/std-paths.ts';
import { type LineMap, lineMapOf } from '../../foundation/text/line-map.ts';
import type { SourceText } from '../../foundation/text/source-text.ts';
import type { Span } from '../../foundation/text/span.ts';
import { fileOfModule, moduleIdOfFile } from '../../project/file-loader.ts';
import type { PackageReading } from '../../project/packages/manifests.ts';
import type { OpenTexts, Workspace } from '../language-service/workspace.ts';
import { editorView } from './project-loader.ts';
import { stdProtocol } from './std-documents.ts';

/** The project a server serves: its workspace, and the documents its modules are. */
export interface ServedProject {
  readonly workspace: Workspace;
  readonly documents: Documents;
}

/** The documents of one project: which module a URI stands for, and back. */
export interface Documents {
  /** The module a document's URI stands for: `uriOf` read back. */
  readonly moduleOf: (uri: string) => ModuleId;
  /** The URI of `module`'s document (banner). */
  readonly uriOf: (module: ModuleId) => string;
}

/** The documents of one project that are open: each one's module as its opening placed it. */
export interface OpenDocuments {
  readonly moduleOf: (uri: string) => ModuleId | undefined;
  readonly uriOf: (module: ModuleId) => string | undefined;
}

const noneOpen: OpenDocuments = { moduleOf: () => undefined, uriOf: () => undefined };

/**
 * The documents of the project at `root`, its dependencies' vendored files among them, placed by
 * the packages the editor's view lays out (project-loader.ts `editorView`), over the texts `open`
 * gives, the workspace's now: a file two copies share is the document of the one the lock lists
 * first. One of `held` is the module its opening placed it as, whatever the packages lay out
 * since: its text is kept under that module until it closes.
 */
export function projectDocuments(
  root: string,
  open: () => OpenTexts,
  reading: PackageReading,
  held: OpenDocuments = noneOpen,
): Documents {
  const place = () => ({
    root,
    cwd: root,
    packages: editorView(root, open(), reading).packages,
  });
  return {
    moduleOf: (uri) => {
      const opened = held.moduleOf(uri);
      if (opened !== undefined) {
        return opened;
      }
      // A file outside the root, or one no module's path can name, stands for itself, as a buffer.
      const path = fileOfUri(uri);
      const file = path === undefined ? undefined : moduleIdOfFile(path, place());
      if (file !== undefined) {
        return file;
      }
      const url = new URL(uri);
      if (url.protocol === stdProtocol) {
        const { pathname } = url;
        return stdModuleId(
          pathname.endsWith(stdExtension) ? pathname.slice(0, -stdExtension.length) : pathname,
        );
      }
      return unnamedModuleId(uri);
    },
    uriOf: (module) => {
      const opened = held.uriOf(module);
      if (opened !== undefined) {
        return opened;
      }
      const std = stdNameOf(module);
      if (std !== undefined) {
        return stdDocumentOf(std);
      }
      const file = fileOfModule(module, place());
      return file === undefined ? module : uriOfFile(file);
    },
  };
}

/** `escaped` with its percent escapes read; undefined when one is malformed (`%zz`). */
function unescaped(escaped: string): string | undefined {
  try {
    return decodeURIComponent(escaped);
  } catch (error) {
    if (error instanceof URIError) {
      return undefined;
    }
    throw error;
  }
}

/** A Windows drive at the head of a file URL's path: `/C:/…`, which names the path `C:/…`. */
const drivePath = /^\/[A-Za-z]:\//u;

/** The path the file URI `uri` names, written as a project's paths are; undefined for any other URI. */
export function fileOfUri(uri: string): string | undefined {
  const url = URL.parse(uri);
  if (url?.protocol !== 'file:') {
    return;
  }
  const path = unescaped(url.pathname);
  return path === undefined ? undefined : normalize(drivePath.test(path) ? path.slice(1) : path);
}

/**
 * What Node's file URLs escape in a path beyond what a URL's own path does (`node:url`
 * `pathToFileURL`): characters a URL would read as its syntax or drop, and four it writes escaped.
 */
const escapedInPath: Readonly<Record<string, string>> = {
  '%': '%25',
  '\\': '%5C',
  '\n': '%0A',
  '\r': '%0D',
  '\t': '%09',
  '?': '%3F',
  '#': '%23',
  '[': '%5B',
  ']': '%5D',
  '|': '%7C',
  '~': '%7E',
};

const escapedCharacter = /[%\\\n\r\t?#[\]|~]/gu;

/**
 * The URI of the file at `file`, spelled as Node's `pathToFileURL` spells it, which the server
 * always wrote and its clients may hold, with no Node built-in: the platform's `URL` escapes a
 * path, and `escapedInPath` adds what Node does besides (locations.test.ts holds the two equal).
 * Rejected: `vscode-uri`, whose spelling differs in thirteen characters (`(`, `@`, `~`, …), so a
 * document opened under one spelling would get its diagnostics under another.
 */
function uriOfFile(file: string): string {
  const url = new URL('file://');
  url.pathname = file.replace(
    escapedCharacter,
    (character) => escapedInPath[character] ?? character,
  );
  return url.href;
}

/** The range `span` covers in `source`. */
export function rangeOf(source: SourceText, span: Span): Range {
  const lines = lineMapOf(source);
  const start = lines.positionAt(span.start);
  const end = lines.positionAt(span.end);
  return {
    start: { line: start.line, character: start.column },
    end: { line: end.line, character: end.column },
  };
}

/** The span `range` covers in `source`: `rangeOf` read back. */
export function spanOf(source: SourceText, range: Range): Span {
  return spanOfRange(lineMapOf(source), range);
}

/** The span `range` covers in the text `lines` maps. */
export function spanOfRange(lines: LineMap, range: Range): Span {
  return { start: offsetIn(lines, range.start), end: offsetIn(lines, range.end) };
}

function offsetIn(lines: LineMap, position: Position): number {
  return lines.offsetAt({ line: position.line, column: position.character });
}

/** The offset `position` stands at in `source`. */
function offsetOf(source: SourceText, position: Position): number {
  return offsetIn(lineMapOf(source), position);
}

/** The module a request's document stands for, its text, and the offset its position stands at. */
export function documentOffset(
  { workspace, documents }: ServedProject,
  { textDocument, position }: TextDocumentPositionParams,
): { readonly module: ModuleId; readonly offset: number; readonly source: SourceText } | undefined {
  const module = documents.moduleOf(textDocument.uri);
  const source = workspace.treeOf(module)?.source;
  return source && { module, offset: offsetOf(source, position), source };
}

/** Where `span` of `module` of `program` is. */
export function locationOf(
  documents: Documents,
  program: Program,
  module: ModuleId,
  span: AnchoredSpan,
): Location {
  const { tree } = programModule(program, module);
  return { uri: documents.uriOf(module), range: rangeOf(tree.source, spanIn(tree, span)) };
}
