/**
 * @vitest-environment happy-dom
 *
 * The code as the page looks at it, as events come: its marks are the same object while nothing
 * they are read off changed, which is all that keeps an editor from drawing them again.
 */

import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { usePlayground } from '../../kit/session/use-playground.ts';
import { ended, waiting } from '../../panels/testing/leave.test-kit.ts';
import { useCodeLooked } from './code-looked.ts';

afterEach(cleanup);

it('gives the same marks through a clock that moves, and others once the run goes on', () => {
  const { view, tell } = scripted();
  tell(...waiting);
  const { result } = renderHook(() =>
    useCodeLooked({ now: usePlayground(view), command: view.send }),
  );
  const before = result.current.marks;
  const { clock = 0 } = view.get();
  tell({ kind: 'clock', now: clock + 1, started: clock });
  expect(view.get().clock).toBe(clock + 1);
  expect(result.current.marks).toBe(before);
  tell(...ended.crashed.slice(waiting.length));
  expect(result.current.marks).not.toBe(before);
});
