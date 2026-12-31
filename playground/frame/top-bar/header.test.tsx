/**
 * @vitest-environment happy-dom
 *
 * The header's one button and its badge over a scripted session (playground/README.md, Page
 * rules): which of Build, Run main and Stop it is as the build and the
 * run stand, and what a press sends.
 */

import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { builds, ended, ready, waiting } from '../../panels/testing/leave.test-kit.ts';
import { editedSource } from '../code/edited-source.test-kit.ts';
import { button, framed, message } from '../framed.test-kit.tsx';

afterEach(cleanup);

/** What a page said of a build offered beside the one in use. */
const offeredWords = /Switch to build|Stay on build|is ready/u;

const named = (name: string) => screen.queryByRole('button', { name });
/** The words of the top bar's one button: the one of the three that is there. */
const topButton = () =>
  ['Build', 'Run main', 'Stop'].filter((name) => named(name) !== null).join(', ');

describe('the brand', () => {
  it("is the brand's symbol as `npm run brand` writes it, in the link to the site", () => {
    framed(ready);
    const image = screen.getByRole('link', { name: 'Ista' }).querySelector('img');
    const written = image?.getAttribute('src')?.replace('data:image/svg+xml,', '');
    const source = readFileSync('brand/symbol.svg', 'utf8').trim();
    expect(decodeURIComponent(written ?? '')).toBe(source);
  });
});

describe('the top button', () => {
  it('runs main while the code is the build in use', () => {
    framed(ready);
    expect(topButton()).toBe('Run main');
    expect(document.body.textContent).toContain('Build 1, up to date');
  });

  it.each([
    ['went on from the build', builds.ahead],
    ['failed to build', builds.failed],
  ])('builds, and runs nothing, while the code %s', (_how, build) => {
    const script = framed([...ready, build]);
    expect(topButton()).toBe('Build');
    expect(document.body.textContent).toContain('Build 1, behind your code');
    fireEvent.click(button('Build'));
    expect(script.sentOf('build')).toEqual([{ kind: 'build' }]);
    expect(script.sentOf('start')).toEqual([]);
  });

  it('builds while no build has worked', () => {
    framed([builds.neverWorked]);
    expect(topButton()).toBe('Build');
  });

  it.each([
    ['the code is the build in use', []],
    ['the code went on meanwhile', [builds.ahead]],
    ['the code failed to build meanwhile', [builds.failed]],
  ])('stops a run that lives, while %s', (_how, since) => {
    const script = framed([...waiting, ...since]);
    expect(topButton()).toBe('Stop');
    fireEvent.click(button('Stop'));
    expect(script.sentOf('stop')).toHaveLength(1);
    expect(script.sentOf('build')).toEqual([]);
  });

  it('builds once a run of older code is stopped, and runs main where the code is the build', () => {
    framed([...ended.stopped, builds.ahead]);
    expect(topButton()).toBe('Build');
    cleanup();
    framed(ended.stopped);
    expect(topButton()).toBe('Run main');
  });

  it('waits, Run main disabled, while a build is being made', () => {
    framed([...ready, builds.making]);
    expect(button('Run main')).toHaveProperty('disabled', true);
  });
});

describe('the code beside a build it went on from', () => {
  const web = editedSource(undefined, { examples: null });

  it('says the errors of a failed attempt, and nothing of an attempt not made', () => {
    framed([...ready, builds.failed]);
    expect(message()).toContain('The code has one error. You are still using build 1');
    cleanup();
    framed([...ready, builds.ahead]);
    expect(message()).not.toContain('The code has');
  });

  it('says no errors only of code that is the build in use', () => {
    framed(ready, web);
    expect(document.body.textContent).toContain('No errors');
    cleanup();
    framed([...ready, builds.ahead], web);
    expect(document.body.textContent).not.toContain('No errors');
  });

  it('marks the tab of a file changed since the build, and of no other', () => {
    framed([...ready, builds.ahead], web);
    expect(screen.queryAllByTitle('Changed since the last build')).toHaveLength(1);
    cleanup();
    framed(ready, web);
    expect(screen.queryAllByTitle('Changed since the last build')).toHaveLength(0);
  });

  it('offers no build beside the one in use', () => {
    framed([...waiting, builds.ahead]);
    expect(document.body.textContent).not.toMatch(offeredWords);
  });
});
