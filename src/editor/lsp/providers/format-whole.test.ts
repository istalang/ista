import { expect, it } from 'vitest';
import { DocumentFormattingRequest } from 'vscode-languageserver/node';
import { openedMain } from '../server.test-kit.ts';

it('formats an unformatted CRLF document with one edit ending at the text end', async () => {
  const text = 'fn   main( ) -> Int: 1\r\n\r\n\r\n\r\n# é𝒳 end';
  const { uri, client } = await openedMain(text);
  const edits = await client.connection.sendRequest(DocumentFormattingRequest.type, {
    textDocument: { uri },
    options: { tabSize: 2, insertSpaces: true },
  });
  expect(edits).toHaveLength(1);
  expect(edits?.[0]?.range).toEqual({
    start: { line: 0, character: 0 },
    end: { line: 4, character: '# é𝒳 end'.length },
  });
  expect(edits?.[0]?.newText).not.toBe(text);
});

it('respells a bare `any` as the program groups its names (§8.3)', async () => {
  const traits = 'trait X { fn x(self: Self) -> Int }\n';
  const { uri, client } = await openedMain(`${traits}fn f<T>(v: any X & T?): ()\n`);
  const edits = await client.connection.sendRequest(DocumentFormattingRequest.type, {
    textDocument: { uri },
    options: { tabSize: 2, insertSpaces: true },
  });
  expect(edits?.[0]?.newText).toBe(`${traits}fn f<T>(v: (any(X) & T)?): ()\n`);
});
