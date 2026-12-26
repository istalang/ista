/**
 * Completion (editor/language-service/completion/), as LSP's completion items: the one place the
 * item model meets the protocol's encoding. The client is told to ask on the service's trigger
 * characters, and a request names the character typed, since the service answers a typed one only
 * at the places it opens.
 *
 * What follows an item's acceptance is a command the client runs: VS Code's, which other clients
 * ignore. A rank becomes a `sortText` ordering by rank, then by name.
 *
 * An item's detail and documentation come when the client asks for the item it shows
 * (`completionItem/resolve`), which the protocol lets every server put off. An item names its list,
 * by the number of the request answered, and its place in it; only the list last answered is kept,
 * the only one a client may still resolve of, so an item of an earlier one is returned as it came.
 */

import {
  type Command,
  type CompletionItem,
  CompletionItemKind,
  InsertTextFormat,
  MarkupKind,
  type Range,
} from 'vscode-languageserver/node';
import { importableStdModules } from '../../../stdlib/stdlib-loader.ts';
import { completionsAt } from '../../language-service/completion/index.ts';
import type {
  Completion,
  CompletionKind,
  FollowUp,
  Insertion,
} from '../../language-service/completion/presentation/item.ts';
import {
  lowestPriority,
  type Rank,
  rankKeys,
} from '../../language-service/completion/presentation/rank.ts';
import { completionTriggers } from '../../language-service/completion/triggers.ts';
import { documentOffset, rangeOf } from '../locations.ts';
import type { Provider } from './provider.ts';

export const completion: Provider = {
  capabilities: {
    completionProvider: { triggerCharacters: [...completionTriggers], resolveProvider: true },
  },
  register: (connection, projects) => {
    let listed: Listed = { list: 0, items: [] };
    connection.onCompletionResolve((item) => described(item, listed));
    connection.onCompletion((params) => {
      const project = projects.of(params.textDocument.uri);
      const { workspace } = project;
      const at = documentOffset(project, params);
      listed = { list: listed.list + 1, items: [] };
      if (at === undefined) {
        return [];
      }
      const { items, replaces } = completionsAt(workspace.program, at.module, at.offset, {
        ...(params.context?.triggerCharacter === undefined
          ? {}
          : { trigger: params.context.triggerCharacter }),
        stdModules: importableStdModules,
      });
      const range = rangeOf(at.source, replaces);
      listed = { ...listed, items };
      return items.map((offered, index) =>
        completionItem(offered, range, { list: listed.list, index }),
      );
    });
  },
};

const kinds = {
  variable: CompletionItemKind.Variable,
  constant: CompletionItemKind.Constant,
  function: CompletionItemKind.Function,
  method: CompletionItemKind.Method,
  field: CompletionItemKind.Field,
  struct: CompletionItemKind.Struct,
  enum: CompletionItemKind.Enum,
  trait: CompletionItemKind.Interface,
  type: CompletionItemKind.Class,
  typeParameter: CompletionItemKind.TypeParameter,
  variant: CompletionItemKind.EnumMember,
  module: CompletionItemKind.Module,
  folder: CompletionItemKind.Folder,
  keyword: CompletionItemKind.Keyword,
  label: CompletionItemKind.Reference,
} as const satisfies Record<CompletionKind, CompletionItemKind>;

const followUps = {
  completion: { title: 'Complete', command: 'editor.action.triggerSuggest' },
  signatureHelp: { title: 'Signature help', command: 'editor.action.triggerParameterHints' },
} as const satisfies Record<FollowUp, Command>;

/** A list answered: its number among the requests, and its items. */
interface Listed {
  readonly list: number;
  readonly items: readonly Completion[];
}

/** An item's list and its place in it, which the item carries as its `data`. */
interface ListedAt {
  readonly list: number;
  readonly index: number;
}

/** `offered`, listed at `at`, as the protocol's item, written over `range` once accepted. */
export function completionItem(offered: Completion, range: Range, at: ListedAt): CompletionItem {
  const { name, kind, insert, next, rank, preselect, commit } = offered;
  const [newText, insertTextFormat] = written(insert ?? { kind: 'text', text: name });
  return {
    label: name,
    kind: kinds[kind],
    data: at,
    textEdit: { range, newText },
    insertTextFormat,
    ...(next === undefined ? {} : { command: followUps[next] }),
    ...(rank === undefined ? {} : { sortText: sortText(rank, name) }),
    ...(preselect === undefined ? {} : { preselect }),
    ...(commit === undefined ? {} : { commitCharacters: [...commit] }),
  };
}

/**
 * `item` with the detail and documentation of the item of `listed` it names, where it is one of
 * that list.
 */
export function described(item: CompletionItem, listed: Listed): CompletionItem {
  const { list, index } = item.data as ListedAt;
  const { detail, documentation } =
    (list === listed.list ? listed.items[index] : undefined)?.describe?.() ?? {};
  return {
    ...item,
    ...(detail === undefined ? {} : { detail }),
    ...(documentation === undefined
      ? {}
      : { documentation: { kind: MarkupKind.Markdown, value: documentation } }),
  };
}

/** What an insertion writes, and the protocol's format for it. */
function written(insert: Insertion): readonly [text: string, format: InsertTextFormat] {
  return insert.kind === 'text'
    ? [insert.text, InsertTextFormat.PlainText]
    : [insert.snippet, InsertTextFormat.Snippet];
}

/**
 * Digits of each key of a `sortText`: fitting, group, priority and order, so every item's keys line
 * up.
 */
const keyDigits = [1, 2, String(lowestPriority).length, String(lowestPriority).length] as const;

/** The rank's keys, then the name. */
function sortText(rank: Rank, name: string): string {
  const keys = rankKeys(rank).map((key, index) => String(key).padStart(keyDigits[index] ?? 0, '0'));
  return `${keys.join('')}${name}`;
}
