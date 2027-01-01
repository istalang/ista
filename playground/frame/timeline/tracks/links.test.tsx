/**
 * @vitest-environment happy-dom
 *
 * The lines of the tracks as the frame draws them (links.tsx): one for each the model reads off
 * the run, where link-paths.ts says it lies.
 */

import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { looking } from '../looking.test-kit.tsx';
import { allShown } from '../model/rows-shown.ts';
import { timelineOf } from '../model/timeline-model.ts';
import { linksDrawn } from './link-paths.ts';

afterEach(cleanup);

const drawn = () =>
  [...document.querySelectorAll('[data-link]')].map((path) => [
    path.getAttribute('data-link'),
    path.getAttribute('d'),
  ]);

describe('the lines of the tracks, drawn', () => {
  it('draws a dotted line from the start to the context it made, where the model says', () => {
    const script = looking();
    const { links, layout } = timelineOf(script.view.get(), new Map(), allShown);
    expect(links.map(({ kind }) => kind)).toContain('started');
    const lines = linksDrawn(links, { layout, rowHeight: 26, middle: 12.5 });
    expect(drawn()).toEqual(lines.map(({ kind, path }) => [kind, path]));
    expect(document.querySelector('[data-link]')?.getAttribute('stroke-dasharray')).toBe('1.5 3.5');
  });
});
