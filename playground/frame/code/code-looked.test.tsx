/**
 * @vitest-environment happy-dom
 *
 * The code as the page looks at it, as events come: its marks are the same object while nothing
 * they are read off changed, which is all that keeps an editor from drawing them again.
 */

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { usePlayground } from '../../kit/session/use-playground.ts';
import { waiting } from '../../panels/testing/leave.test-kit.ts';
import { useCodeLooked } from './code-looked.ts';

afterEach(cleanup);

it.each([
  ['at the present', undefined],
  ['at a place looked back at', { run: 1, moment: 0 }],
])(
  'gives the same marks %s through a clock that moves, and others at another place',
  (_where, position) => {
    const { view, tell } = scripted();
    tell(...waiting);
    view.look(position);
    expect(view.get().position).toEqual(position);
    const { result } = renderHook(() =>
      useCodeLooked({ now: usePlayground(view), command: view.send }),
    );
    const before = result.current.marks;
    const { clock = 0 } = view.get();
    tell({ kind: 'clock', now: clock + 1, started: clock });
    expect(view.get().clock).toBe(clock + 1);
    expect(result.current.marks).toBe(before);
    act(() => view.look(position === undefined ? { run: 1, moment: 0 } : undefined));
    expect(result.current.marks).not.toBe(before);
  },
);
