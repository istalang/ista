/**
 * The question asked before another example replaces edited code (the canvas, Messages): the
 * frame's one message, with the two answers a shell takes (web-shell.ts, `answer`).
 */

import type { SourceQuestion } from '../../frame/message/message.tsx';
import type { WebShell } from '../web-shell.ts';
import type { Example } from './examples.ts';

/** The question of opening `asked` over edited code; none while nothing is asked. */
export function replaceQuestion(
  asked: Example | undefined,
  answer: WebShell['answer'],
): SourceQuestion | undefined {
  return asked === undefined
    ? undefined
    : {
        words: `Opening “${asked.title}” replaces the code you edited, and starts clean.`,
        actions: [
          { title: `Open ${asked.title}`, tone: 'you', press: () => answer(true) },
          { title: 'Keep my code', tone: 'plain', press: () => answer(false) },
        ],
      };
}
