/**
 * A frame of the editor alone, with a start, a stop and how the run stands: what the site shows
 * of its playground until the page kit's frame is built (`playground/frame/`), which replaces it
 * in page.ts (docs/work/playground/debts.md).
 */

import { EditorPlace } from 'ista-playground/web/editor-place';
import type { WebFrameProps } from 'ista-playground/web/frame';
import { useCallback, useSyncExternalStore } from 'react';

const words = { run: 'Run', stop: 'Stop', none: 'Nothing ran yet.' } as const;

export function BareFrame({ view, source }: WebFrameProps) {
  const { build, run, starts, logs } = useSyncExternalStore(view.subscribe, view.get);
  const main = build?.taken?.main;
  const start = useCallback(() => {
    if (main !== undefined) {
      view.send({ kind: 'start', function: main, arguments: '[]' });
    }
  }, [view, main]);
  const stop = useCallback(() => {
    view.send({ kind: 'stop' });
  }, [view]);
  const results = [...starts.values()].flatMap(({ name, result }) =>
    result === undefined ? [] : [`${name} gave ${result}`],
  );
  const stands = run?.life === 'ended' ? `Ended: ${run.end?.how}` : (run?.life ?? words.none);
  return (
    <div className="grid h-full min-h-0 grid-rows-[1fr_auto]">
      <EditorPlace editor={source.editor} className="min-h-0" />
      <div className="flex flex-wrap items-center gap-3 p-3">
        <button
          type="button"
          className="rounded border px-2 py-1 font-semibold"
          disabled={main === undefined}
          onClick={start}
        >
          {words.run}
        </button>
        <button type="button" className="rounded border px-2 py-1" onClick={stop}>
          {words.stop}
        </button>
        <output>{[stands, ...results].join(' · ')}</output>
        <output>{logs.at(-1)?.text}</output>
      </div>
    </div>
  );
}
