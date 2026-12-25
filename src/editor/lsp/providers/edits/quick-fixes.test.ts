import { expect, it } from 'vitest';
import { CodeActionRequest } from 'vscode-languageserver/node';
import { applyEdits } from '../../../../foundation/text/edits.ts';
import { createSourceText } from '../../../../foundation/text/source-text.ts';
import { spanOf } from '../../locations.ts';
import { openedMain } from '../../server.test-kit.ts';

it.each([
  [2143, 'fn f(mut mut xs: Array<Int>) -> Array<Int>: xs'],
  [2145, 'fn f(esc xs: &Array<Int>): xs.push(1)'],
  [5009, 'fn f() -> Int: { let x = 1; x }'],
])(
  'applies the fix for %i through a code action, and the diagnostic is gone',
  async (code, text) => {
    const { uri, client, diagnostics } = await openedMain(text);
    const diagnostic = diagnostics.find((each) => each.code === code);
    if (diagnostic === undefined) {
      throw new Error(`No diagnostic ${code}.`);
    }
    const [action] =
      (await client.connection.sendRequest(CodeActionRequest.type, {
        textDocument: { uri },
        range: diagnostic.range,
        context: { diagnostics: [diagnostic], only: ['quickfix'] },
      })) ?? [];
    const edits =
      action !== undefined && 'edit' in action ? action.edit?.changes?.[uri] : undefined;
    if (edits === undefined) {
      throw new Error(`No fix for ${code}.`);
    }
    const republished = client.nextDiagnostics(uri);
    const source = createSourceText('main.ista', text);
    const spans = edits.map(({ range, newText }) => ({
      span: spanOf(source, range),
      text: newText,
    }));
    await client.change(uri, applyEdits(text, spans));
    expect((await republished).map((each) => each.code)).not.toContain(code);
  },
);

it('offers nothing for a request that asks for another kind of action, or for a range away from the diagnostic', async () => {
  const text = 'fn f() -> Int: { let x = 1; x }\nfn g() -> Int: 2\n';
  const { uri, client, diagnostics } = await openedMain(text);
  const diagnostic = diagnostics.find((each) => each.code === 5009);
  if (diagnostic === undefined) {
    throw new Error('No diagnostic 5009.');
  }
  const ask = (range: typeof diagnostic.range, only: string[]) =>
    client.connection.sendRequest(CodeActionRequest.type, {
      textDocument: { uri },
      range,
      context: { diagnostics: [diagnostic], only },
    });
  expect(await ask(diagnostic.range, ['refactor'])).toEqual([]);
  const away = { start: { line: 1, character: 0 }, end: { line: 1, character: 5 } };
  expect(await ask(away, ['quickfix'])).toEqual([]);
  expect(await ask(diagnostic.range, ['quickfix'])).toHaveLength(1);
});
