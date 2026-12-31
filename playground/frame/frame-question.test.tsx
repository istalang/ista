/**
 * @vitest-environment happy-dom
 *
 * What a page's own source asks (frame.tsx, `SourceQuestion`): the frame's one message while it
 * stands, before the frame's own, and after a lost session alone.
 */

import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { builds, waiting } from '../panels/testing/leave.test-kit.ts';
import { editedSource } from './code/edited-source.test-kit.ts';
import type { EditedSource } from './frame.tsx';
import { button, framed, message } from './framed.test-kit.tsx';
import type { SourceQuestion } from './message/message.tsx';

afterEach(cleanup);

const WORDS = 'Opening “Order” replaces the code you edited, and starts clean.';

const asking = (question: SourceQuestion): EditedSource => ({
  ...editedSource(),
  question,
});

describe('the frame, asked a question by its source', () => {
  it('asks it as its one message, before its own, and presses its answers', () => {
    const pressed: string[] = [];
    framed(
      [...waiting, builds.failed],
      asking({
        words: WORDS,
        actions: [
          { title: 'Open Order', tone: 'you', press: () => pressed.push('open') },
          { title: 'Keep my code', tone: 'plain', press: () => pressed.push('keep') },
        ],
      }),
    );
    expect(message()).toContain(WORDS);
    expect(message()).not.toContain('You are still using build 1');
    fireEvent.click(button('Open Order'));
    fireEvent.click(button('Keep my code'));
    expect(pressed).toEqual(['open', 'keep']);
  });

  it('says its own message once nothing is asked', () => {
    framed([...waiting, builds.failed], editedSource());
    expect(message()).toContain('You are still using build 1');
  });

  it('says a lost session first: nothing is answered until it is back', () => {
    const script = framed(waiting, asking({ words: WORDS, actions: [] }));
    script.lose();
    expect(message()).toContain('Lost the connection');
    expect(message()).not.toContain('Opening');
  });
});
