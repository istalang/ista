/**
 * @vitest-environment happy-dom
 *
 * The debugger's tree of what ran, as of the place the page looks at.
 */

import { act, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ended } from '../testing/leave.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Debugger } from './debugger.tsx';

afterEach(cleanup);

const panel = { default: Debugger };
const text = () => document.body.textContent ?? '';

describe('the debugger, by the place looked at', () => {
  it('draws the tree as it stood there: what ran since not yet, and nothing over', () => {
    const { view } = paneled(panel, ended.finished);
    expect(text()).toContain('requestLeave 1not savedreturned');
    act(() => view.look({ run: 1, moment: 1 }));
    expect(text()).not.toContain('returned');
    expect(text()).not.toContain('ended');
  });
});
