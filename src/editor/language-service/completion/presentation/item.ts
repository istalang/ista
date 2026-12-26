/**
 * What completion hands an editor for each item: the name it filters by, and what accepting it
 * does. The model holds what the scenario catalogue asks of an item (docs/work/done/completion/
 * mechanics.md) in the service's own terms, so the protocol's encoding (`sortText`, snippet
 * syntax, commands) has one home, the LSP provider.
 *
 * Every field beyond `name` and `kind` is optional and absent means the editor's default: the name
 * is inserted, nothing follows, items sort by name, none is preselected. What an accepted item is
 * written over is the list's (`CompletionList`, ../index.ts), one span for every item.
 *
 * What an editor shows of an item beside its name, its detail and its documentation, is read only
 * for the item it shows (`describe`): a list holds hundreds, and a function's signature may need
 * its body checked for the result it infers.
 */

import type { Rank } from './rank.ts';

/** `type` is a type of no kind of its own here: an alias, or one the binder doesn't tell apart. */
export type CompletionKind =
  | 'variable'
  | 'constant'
  | 'function'
  | 'method'
  | 'field'
  | 'struct'
  | 'enum'
  | 'trait'
  | 'type'
  | 'typeParameter'
  | 'variant'
  | 'module'
  | 'folder'
  | 'keyword'
  | 'label';

export interface Completion {
  readonly name: string;
  readonly kind: CompletionKind;
  /** What the editor shows of the item once it is the one shown; absent where nothing is. */
  readonly describe?: () => Description;
  /** What accepting the item writes in place of the name being typed. */
  readonly insert?: Insertion;
  /** What the editor asks for once the item is accepted. */
  readonly next?: FollowUp;
  readonly rank?: Rank;
  /** The item the list opens on, at most one per list. */
  readonly preselect?: true;
  /** Characters whose typing accepts the item before being written themselves. */
  readonly commit?: readonly string[];
}

export interface Description {
  /** A function's signature, or a field's type. */
  readonly detail?: string;
  /** Markdown, as a docstring reads. */
  readonly documentation?: string;
}

/**
 * Text written as it is, or a snippet: text with tab stops (`$1`, `${1:name}`) and the final
 * cursor (`$0`), whose literal `$`, `}` and `\` are escaped with `\`.
 */
export type Insertion =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'snippet'; readonly snippet: string };

/** A list of completions, as after a field's `name: `, or the signature of the call just opened. */
export type FollowUp = 'completion' | 'signatureHelp';
