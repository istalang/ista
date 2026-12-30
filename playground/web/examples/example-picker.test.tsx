/**
 * @vitest-environment happy-dom
 *
 * The example picker (the canvas, ShellPicker) over a shell of its own making: what its button
 * and its menu say, what a press chooses, and what closes the menu; and the question asked
 * before edited code is replaced, as the frame's message.
 */

import { stored } from '@istalang/ista/playground';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { WebShell } from '../web-shell.ts';
import { ExamplePicker } from './example-picker.tsx';
import type { Example } from './examples.ts';
import { replaceQuestion } from './replace-question.ts';

afterEach(cleanup);

const example = (id: string, title: string, description: string): Example => ({
  id,
  title,
  description,
  text: '',
  hosts: [],
});
const leave = example('leave', 'Leave request', 'Asks a manager for days off');
const order = example('order', 'Order', 'Charges a card, then waits for the delivery');
const COSTS = 'Opening another example replaces the code and starts clean.';

/** A picker over `leave` open, and the ids its presses chose. */
function picker() {
  const chosen: string[] = [];
  const shell = {
    examples: [leave, order],
    chosen: stored({ open: leave, asked: undefined }),
    choose: (id: string) => chosen.push(id),
  } as unknown as WebShell;
  render(<ExamplePicker shell={shell} />);
  return chosen;
}

const openerName = /^Example/u;
const leaveChoice = /^Leave request/u;
const orderChoice = /^Order/u;
const opener = () => screen.getByRole('button', { name: openerName });
const choices = () =>
  screen
    .getAllByRole('button')
    .filter((each) => each !== opener())
    .map(({ textContent }) => textContent);

describe('the example picker', () => {
  it('names the example open, its menu closed', () => {
    picker();
    expect(opener().textContent).toContain('Leave request');
    expect(opener().getAttribute('aria-expanded')).toBe('false');
    expect(document.body.textContent).not.toContain(COSTS);
  });

  it('lists every example with what it does, the open one marked, and what opening one costs', () => {
    picker();
    fireEvent.click(opener());
    expect(opener().getAttribute('aria-expanded')).toBe('true');
    expect(choices()).toEqual([
      'Leave requestAsks a manager for days off',
      'OrderCharges a card, then waits for the delivery',
    ]);
    expect(screen.getByRole('button', { name: leaveChoice, current: true })).toBeDefined();
    expect(document.body.textContent).toContain(COSTS);
  });

  it('chooses the example pressed, and closes', () => {
    const chosen = picker();
    fireEvent.click(opener());
    fireEvent.click(screen.getByRole('button', { name: orderChoice }));
    expect(chosen).toEqual(['order']);
    expect(choices()).toEqual([]);
  });

  it.each([
    ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
    ['a press outside it', () => fireEvent.pointerDown(document.body)],
    ['its own button', () => fireEvent.click(opener())],
  ])('closes at %s, choosing nothing', (_how, close) => {
    const chosen = picker();
    fireEvent.click(opener());
    close();
    expect(choices()).toEqual([]);
    expect(chosen).toEqual([]);
  });

  it('stays open at a press inside its menu that chooses nothing', () => {
    picker();
    fireEvent.click(opener());
    fireEvent.pointerDown(within(document.body).getByText(COSTS));
    expect(choices()).toHaveLength(2);
  });
});

describe('the question before edited code is replaced', () => {
  it('asks nothing while nothing is asked', () => {
    expect(replaceQuestion(undefined, () => undefined)).toBeUndefined();
  });

  it('names the example asked for, and answers the shell by what is pressed', () => {
    const answers: boolean[] = [];
    const question = replaceQuestion(order, (replace) => answers.push(replace));
    expect(question?.words).toBe('Opening “Order” replaces the code you edited, and starts clean.');
    expect(question?.actions.map(({ title }) => title)).toEqual(['Open Order', 'Keep my code']);
    for (const { press } of question?.actions ?? []) {
      press();
    }
    expect(answers).toEqual([true, false]);
  });
});
