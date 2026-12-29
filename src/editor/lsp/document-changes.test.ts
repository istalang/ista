/**
 * A document's changes as an editor sends them (document-changes.ts): whatever ranges and whole
 * texts one notification holds, the text is what making them one after the other gives, and a
 * server given them holds that text, so its diagnostics are of what the editor shows.
 */

import fc from 'fast-check';
import { expect, it } from 'vitest';
import type { TextDocumentContentChangeEvent } from 'vscode-languageserver';
import { whenFileDone } from '../../../test/teardowns.ts';
import { LineMap } from '../../foundation/text/line-map.ts';
import { memoryFiles } from '../../project/files/memory-files.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import { changedText } from './document-changes.ts';
import { startedClient } from './server.test-kit.ts';

/** A change by offsets, each wrapped into the text it meets; no span replaces the whole text. */
interface OffsetChange {
  readonly span: { readonly from: number; readonly to: number } | undefined;
  readonly text: string;
}

const someText = fc.stringMatching(/^[a-c é😀\n\r]{0,24}$/u);

const offsetChange: fc.Arbitrary<OffsetChange> = fc.record({
  span: fc.option(fc.record({ from: fc.nat(), to: fc.nat() }), { nil: undefined }),
  text: someText,
});

/** `change` as the protocol writes it for `text`, and the text it leaves. */
function made(
  text: string,
  { span, text: inserted }: OffsetChange,
): { readonly sent: TextDocumentContentChangeEvent; readonly left: string } {
  if (span === undefined) {
    return { sent: { text: inserted }, left: inserted };
  }
  const [start, end] = [span.from, span.to]
    .map((offset) => offset % (text.length + 1))
    .toSorted((first, second) => first - second) as [number, number];
  const lines = new LineMap(text);
  const [from, to] = [start, end].map((offset) => {
    const { line, column } = lines.positionAt(offset);
    return { line, character: column };
  }) as [{ line: number; character: number }, { line: number; character: number }];
  // A position is read back to the offset it was made from, but inside a line break of two
  // characters, which has no position: the text left is told by what the range reads as.
  const read = (position: { line: number; character: number }) =>
    lines.offsetAt({ line: position.line, column: position.character });
  return {
    sent: { range: { start: from, end: to }, text: inserted },
    left: text.slice(0, read(from)) + inserted + text.slice(read(to)),
  };
}

it('leaves the text each change in turn makes, ranges and whole texts alike', () => {
  fc.assert(
    fc.property(someText, fc.array(offsetChange, { maxLength: 6 }), (text, changes) => {
      let expected = text;
      const sent = changes.map((change) => {
        const one = made(expected, change);
        expected = one.left;
        return one.sent;
      });
      expect(changedText(text, sent)).toBe(expected);
    }),
  );
});

it('reads a range past the text as its end, so no change throws', () => {
  const past = { start: { line: 9, character: 9 }, end: { line: 12, character: 0 } };
  expect(changedText('a\nb', [{ range: past, text: '!' }])).toBe('a\nb!');
});

it('serves a document edited by ranges: two in one change, then diagnostics of the text they made', async () => {
  const root = '/play';
  const uri = 'file:///play/main.ista';
  const reading = {
    files: memoryFiles(new Map([[`${root}/main.ista`, '']])),
    sideRunner: testSideRunner,
  };
  const { client, stop } = await startedClient(root, {}, reading);
  whenFileDone(stop);
  const opened = client.nextDiagnostics(uri);
  await client.open(uri, 'fn main() -> Int: 1\n');
  expect(await opened).toEqual([]);
  const broken = client.nextDiagnostics(uri);
  // `1` becomes `"no"`, then the `"no"` just written becomes `"still no"`: the second range is of
  // the text the first left.
  await client.edit(uri, [
    { range: { start: { line: 0, character: 18 }, end: { line: 0, character: 19 } }, text: '"no"' },
    {
      range: { start: { line: 0, character: 19 }, end: { line: 0, character: 21 } },
      text: 'still no',
    },
  ]);
  expect(await broken).toMatchObject([
    { range: { start: { line: 0, character: 18 }, end: { line: 0, character: 28 } } },
  ]);
  const mended = client.nextDiagnostics(uri);
  await client.edit(uri, [
    { range: { start: { line: 0, character: 18 }, end: { line: 0, character: 28 } }, text: '2' },
  ]);
  expect(await mended).toEqual([]);
  expect(client.initialized.capabilities.textDocumentSync).toBe(2);
});
