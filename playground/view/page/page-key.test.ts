/**
 * @vitest-environment happy-dom
 *
 * The page's keys by the keyboard pressing them: `Mod` is ⌘ on a Mac and Control elsewhere, and
 * `Ctrl` the Control key on both.
 */

import { cleanup, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePageKey } from './page-key.ts';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const agents = {
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
  other: 'Mozilla/5.0 (X11; Linux x86_64)',
};

/** How often `keys` acted over the presses of `key` with Control, then with ⌘, on `agent`. */
function presses(agent: string, keys: string, key: string): readonly [number, number] {
  vi.spyOn(globalThis.navigator, 'userAgent', 'get').mockReturnValue(agent);
  const act = vi.fn<() => void>();
  renderHook(() => usePageKey(keys, act));
  fireEvent.keyDown(document.body, { key, ctrlKey: true });
  const byControl = act.mock.calls.length;
  fireEvent.keyDown(document.body, { key, metaKey: true });
  cleanup();
  return [byControl, act.mock.calls.length - byControl];
}

describe("a page's key", () => {
  it('spelled Ctrl is the Control key on every keyboard, never ⌘', () => {
    expect(presses(agents.mac, 'Ctrl+`', '`')).toEqual([1, 0]);
    expect(presses(agents.other, 'Ctrl+`', '`')).toEqual([1, 0]);
  });

  it("spelled Mod is ⌘ on a Mac, where Control is the caret's, and Control elsewhere", () => {
    expect(presses(agents.mac, 'Mod+B', 'b')).toEqual([0, 1]);
    expect(presses(agents.other, 'Mod+B', 'b')).toEqual([1, 0]);
  });
});
