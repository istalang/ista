/**
 * @vitest-environment happy-dom
 *
 * The page's own state: a part of it given to code of another author is that code's alone, so a
 * key it picks never writes the frame's.
 */

import { act, cleanup, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { afterEach, expect, it } from 'vitest';
import { emptyPageState, PageStateContext, PageStateScope, usePageState } from './page-state.ts';

afterEach(cleanup);

it('keeps a scoped part apart from the page and from another part, under the same key', () => {
  const page = emptyPageState();
  const within =
    (name?: string) =>
    ({ children }: { readonly children: ReactNode }) =>
      createElement(
        PageStateContext,
        { value: page },
        name === undefined ? children : createElement(PageStateScope, { name, children }),
      );
  const noted = (name?: string) =>
    renderHook(() => usePageState('note', 'nothing'), { wrapper: within(name) }).result;
  const frame = noted();
  const outbox = noted('panel:mail/outbox');
  const inbox = noted('panel:mail/inbox');
  act(() => outbox.current[1]('sent'));
  expect(outbox.current[0]).toBe('sent');
  expect(frame.current[0]).toBe('nothing');
  expect(inbox.current[0]).toBe('nothing');
  expect(page.get('note')).toBeUndefined();
});
