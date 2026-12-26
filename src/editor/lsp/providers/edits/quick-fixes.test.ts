/**
 * Quick fixes through the protocol: each applies through a code action and leaves its diagnostic
 * gone, and one that can't be made where it was asked is shown disabled, with its reason.
 */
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

it("shows a fix that can't be made as a disabled action giving its reason, with no edit", async () => {
  const { uri, client, diagnostics } = await openedMain(
    "from './clock' import Ticks\nstruct Duration { n: Int }\nstruct T implements Ticks {}\n",
    {
      'clock.ista':
        "from '/std/time' import Duration\ntrait Ticks { fn every(self: Self) -> Duration }\n",
    },
  );
  const [diagnostic] = diagnostics;
  if (diagnostic === undefined) {
    throw new Error('No diagnostic.');
  }
  const actions = await client.connection.sendRequest(CodeActionRequest.type, {
    textDocument: { uri },
    range: diagnostic.range,
    context: { diagnostics: [diagnostic], only: ['quickfix'] },
  });
  expect(actions).toEqual([
    {
      kind: 'quickfix',
      title: 'Declare missing members',
      disabled: { reason: "'Duration' names something else in this module." },
    },
  ]);
});
