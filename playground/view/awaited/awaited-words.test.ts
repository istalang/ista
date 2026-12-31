/** What is awaited, named bare (the canvas, Words). */

import { describe, expect, it } from 'vitest';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { waiting } from '../../panels/testing/leave.test-kit.ts';
import { timerDue } from '../../panels/testing/leave-history.test-kit.ts';
import { awaitedWords } from './awaited-words.ts';

describe('what is awaited', () => {
  it('is named bare: a call by its function, a timer, a context by its name', () => {
    const script = scripted();
    script.tell(...waiting);
    const words = awaitedWords(script.view.get());
    expect(words({ kind: 'call', call: 1 })).toBe('approve');
    expect(words({ kind: 'timer', timer: 1, until: timerDue })).toBe('timer');
    expect(words({ kind: 'instance', instance: 'welcome' })).toBe('welcome');
  });
});
