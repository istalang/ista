/**
 * The examples of a page's playground: the one open with its introduction, the others to choose,
 * and the question asked before edited code is replaced
 * (docs/work/playground/design.md §3). It renders what the shell holds and decides nothing.
 */

import { type ChangeEvent, useCallback, useId, useSyncExternalStore } from 'react';
import type { WebShell } from '../web-shell.ts';
import type { Example } from './examples.ts';

const words = {
  example: 'Example',
  replace: 'Replace my code',
  keep: 'Keep editing',
  asks: (title: string) => `Opening “${title}” replaces the code you edited.`,
} as const;

/** The question asked before `asked` replaces edited code. */
function ReplaceQuestion({
  asked,
  answer,
}: {
  readonly asked: Example;
  readonly answer: WebShell['answer'];
}) {
  const questionId = useId();
  const replace = useCallback(() => answer(true), [answer]);
  const keep = useCallback(() => answer(false), [answer]);
  return (
    <div
      role="alertdialog"
      aria-labelledby={questionId}
      className="flex flex-wrap items-center gap-2 rounded border p-2"
    >
      <p id={questionId}>{words.asks(asked.title)}</p>
      <button type="button" className="rounded border px-2 py-1 font-semibold" onClick={replace}>
        {words.replace}
      </button>
      <button type="button" className="rounded border px-2 py-1" onClick={keep}>
        {words.keep}
      </button>
    </div>
  );
}

/** The picker of `shell`'s examples. */
export function ExamplePicker({ shell }: { readonly shell: WebShell }) {
  const { open, asked } = useSyncExternalStore(shell.chosen.subscribe, shell.chosen.get);
  const pickerId = useId();
  const { choose } = shell;
  const chosen = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => choose(event.target.value),
    [choose],
  );
  return (
    <div className="flex flex-col gap-2 p-3">
      <div className="flex items-center gap-2">
        <label htmlFor={pickerId} className="font-semibold">
          {words.example}
        </label>
        <select
          id={pickerId}
          className="rounded border px-2 py-1"
          value={open.id}
          onChange={chosen}
        >
          {shell.examples.map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      </div>
      <p>{open.introduction}</p>
      {asked === undefined ? null : <ReplaceQuestion asked={asked} answer={shell.answer} />}
    </div>
  );
}
