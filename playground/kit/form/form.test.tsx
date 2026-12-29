/**
 * @vitest-environment happy-dom
 *
 * The kit's form: what is typed is the page's own, so it outlives the form's component, and an
 * answer that comes back late changes nothing that was typed while it was awaited.
 */

import { encodeJson } from '@istalang/ista/json';
import type { Typed } from '@istalang/ista/playground';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { emptyPageState, PageStateContext } from '../page-state.ts';
import { Form } from './form.tsx';

afterEach(cleanup);

const SEND = 'Send';
const text: Typed = { schema: { type: 'string' }, types: {} };
const whole: Typed = { schema: { type: 'integer' }, types: {} };
const typedIn = () => (screen.getByLabelText('note', { exact: false }) as HTMLInputElement).value;
const type = (value: string) =>
  fireEvent.change(screen.getByLabelText('note', { exact: false }), { target: { value } });
const send = () => fireEvent.click(screen.getByRole('button', { name: SEND }));

it('hands over several values in the order of its fields, and nothing while one lacks something', () => {
  const taken: string[] = [];
  render(
    <Form
      fields={[
        { name: 'days', typed: whole },
        { name: 'note', typed: text },
      ]}
      name="leave"
      onSubmit={(values) => {
        taken.push(encodeJson(values));
      }}
      submit={SEND}
    />,
  );
  type('rest');
  send();
  expect(taken).toEqual([]);
  fireEvent.change(screen.getByLabelText('days', { exact: false }), { target: { value: '3' } });
  send();
  expect(taken).toEqual(['[3,"rest"]']);
});

it('says a refusal in the form, and keeps what was typed while the answer was awaited', async () => {
  let answer: (refused: string | undefined) => void = () => undefined;
  render(
    <Form
      fields={[{ name: 'note', typed: text }]}
      name="note"
      onSubmit={() =>
        new Promise<string | undefined>((resolve) => {
          answer = resolve;
        })
      }
      submit={SEND}
    />,
  );
  type('first');
  send();
  type('first and more');
  await act(async () => {
    answer('Not now.');
    await Promise.resolve();
  });
  expect(screen.getByRole('alert').textContent).toBe('Not now.');
  expect(typedIn()).toBe('first and more');
});

it('keeps what was typed while its component is gone, by its name in the page', () => {
  const page = emptyPageState();
  const drawn = (
    <PageStateContext value={page}>
      <Form
        fields={[{ name: 'note', typed: text }]}
        name="kept"
        onSubmit={() => undefined}
        submit={SEND}
      />
    </PageStateContext>
  );
  const { unmount } = render(drawn);
  type('half an answer');
  unmount();
  render(drawn);
  expect(typedIn()).toBe('half an answer');
});

it('leaves a field with a default to it, or sends what is given, an empty text too', () => {
  const noted: Typed = {
    schema: {
      type: 'object',
      properties: { by: { type: 'string' }, note: { type: 'string' } },
      required: ['by'],
    },
    types: {},
  };
  const taken: string[] = [];
  render(
    <Form
      fields={[{ name: 'value', typed: noted }]}
      name="noted"
      onSubmit={(values) => {
        taken.push(encodeJson(values));
      }}
      submit={SEND}
    />,
  );
  fireEvent.change(screen.getByLabelText('by', { exact: false }), { target: { value: 'ada' } });
  send();
  fireEvent.click(screen.getByRole('radio', { name: 'a value' }));
  send();
  fireEvent.click(screen.getByRole('radio', { name: 'its default' }));
  send();
  expect(taken).toEqual(['[{"by":"ada"}]', '[{"by":"ada","note":""}]', '[{"by":"ada"}]']);
});
