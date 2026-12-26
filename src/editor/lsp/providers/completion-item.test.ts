/**
 * The item model as the protocol's items: a rank orders a list the way the client sorts it, by
 * `sortText`, and what an item writes over the list's range or runs once accepted is said in the
 * protocol's terms.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CompletionItemKind, InsertTextFormat, MarkupKind } from 'vscode-languageserver/node';
import type { Completion } from '../../language-service/completion/presentation/item.ts';
import { type Rank, rankGroups } from '../../language-service/completion/presentation/rank.ts';
import { completionItem, described } from './completion.ts';

/** The first item of the first list answered. */
const first = { list: 1, index: 0 };

/** What the items are written over once accepted. */
const range = { start: { line: 0, character: 22 }, end: { line: 0, character: 24 } };

const ranked = fc.record({
  name: fc.string({ minLength: 1, maxLength: 6 }),
  rank: fc.record(
    {
      fitsExpected: fc.boolean(),
      group: fc.constantFrom(...rankGroups),
      priority: fc.integer({ min: 0, max: 999 }),
      order: fc.integer({ min: 0, max: 999 }),
    },
    { requiredKeys: ['fitsExpected'] },
  ),
});

/** The order a rank promises: fitting items first, then by group, priority, order and name. */
function byRank(a: { name: string; rank: Rank }, b: { name: string; rank: Rank }): number {
  const groupOf = ({ group }: Rank) => (group === undefined ? 0 : rankGroups.indexOf(group));
  return (
    Number(b.rank.fitsExpected) - Number(a.rank.fitsExpected) ||
    groupOf(a.rank) - groupOf(b.rank) ||
    (a.rank.priority ?? 0) - (b.rank.priority ?? 0) ||
    (a.rank.order ?? 0) - (b.rank.order ?? 0) ||
    (a.name < b.name ? -1 : Number(a.name > b.name))
  );
}

describe('completion items', () => {
  it('sort by sortText in the order their ranks promise', () => {
    fc.assert(
      fc.property(fc.array(ranked, { maxLength: 12 }), (offered) => {
        const items = offered.map((each) => ({
          ...each,
          sortText: completionItem({ ...each, kind: 'variable' }, range, first).sortText ?? '',
        }));
        const bySortText = items.toSorted((a, b) =>
          a.sortText < b.sortText ? -1 : Number(a.sortText > b.sortText),
        );
        expect(bySortText.map(({ name, rank }) => ({ name, rank }))).toEqual(
          offered.toSorted(byRank),
        );
      }),
    );
  });

  it('insert text or a snippet, run what follows, keep a preselection and name their place', () => {
    const field: Completion = {
      name: 'first',
      kind: 'field',
      describe: () => ({ documentation: 'The first.' }),
      insert: { kind: 'text', text: 'first: ' },
      next: 'completion',
      preselect: true,
      commit: [],
    };
    expect(completionItem(field, range, { list: 2, index: 3 })).toEqual({
      label: 'first',
      kind: CompletionItemKind.Field,
      data: { list: 2, index: 3 },
      textEdit: { range, newText: 'first: ' },
      insertTextFormat: InsertTextFormat.PlainText,
      command: { title: 'Complete', command: 'editor.action.triggerSuggest' },
      preselect: true,
      commitCharacters: [],
    });
    const call: Completion = {
      name: 'plus',
      kind: 'function',
      insert: { kind: 'snippet', snippet: 'plus($0)' },
      next: 'signatureHelp',
    };
    expect(completionItem(call, range, first)).toEqual({
      label: 'plus',
      kind: CompletionItemKind.Function,
      data: first,
      textEdit: { range, newText: 'plus($0)' },
      insertTextFormat: InsertTextFormat.Snippet,
      command: { title: 'Signature help', command: 'editor.action.triggerParameterHints' },
    });
  });

  it('write the name over the range when the model says nothing more', () => {
    expect(completionItem({ name: 'while', kind: 'keyword' }, range, first)).toEqual({
      label: 'while',
      kind: CompletionItemKind.Keyword,
      data: first,
      textEdit: { range, newText: 'while' },
      insertTextFormat: InsertTextFormat.PlainText,
    });
  });

  it('take their detail and documentation when resolved, from the list they name their place in', () => {
    const items: readonly Completion[] = [
      { name: 'while', kind: 'keyword' },
      {
        name: 'plus',
        kind: 'function',
        describe: () => ({ detail: 'fn plus(a: Int) -> Int', documentation: 'Adds one.' }),
      },
    ];
    const [keyword, call] = items.map((offered, index) =>
      completionItem(offered, range, { list: 1, index }),
    );
    const listed = { list: 1, items };
    expect(keyword && described(keyword, listed)).toEqual(keyword);
    expect(call && described(call, listed)).toEqual({
      ...call,
      detail: 'fn plus(a: Int) -> Int',
      documentation: { kind: MarkupKind.Markdown, value: 'Adds one.' },
    });
  });

  it('stay as they came when resolved after another list was answered, alike or not', () => {
    const plus: Completion = {
      name: 'plus',
      kind: 'function',
      describe: () => ({ detail: 'fn plus(a: Int) -> Int' }),
    };
    const stale = completionItem(plus, range, { list: 1, index: 0 });
    expect(described(stale, { list: 2, items: [plus] })).toEqual(stale);
    expect(described(stale, { list: 2, items: [] })).toEqual(stale);
  });
});
