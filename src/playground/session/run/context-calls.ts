/**
 * The calls into running contexts a page asked of a session (docs/work/playground/design.md
 * §4.2), each answered when its context is: with what it gave, or refused as it panicked or as its
 * run ended first.
 */

import type { Answered } from '../../protocol/page-commands.ts';
import type { Told } from '../../protocol/runner-told.ts';
import { type CommandOf, done, refused } from '../command-answers.ts';
import type { RunnerLink } from '../runner-link.ts';

type CallEnd = Extract<Told, { kind: 'returned' }>['end'];

export class ContextCalls {
  readonly #asked = new Map<string, (end: CallEnd) => void>();
  #count = 0;

  /** Makes the call `command` asks on the runner `link` holds; how it ended. */
  async ask(link: RunnerLink, command: CommandOf<'call'>): Promise<Answered<'call'>> {
    const { context, function: function_, arguments: passed } = command;
    this.#count += 1;
    const id = `page#${this.#count}`;
    const end = await new Promise<CallEnd>((resolve) => {
      this.#asked.set(id, resolve);
      link.turn({ kind: 'call', id, context, function: function_, arguments: passed });
    });
    switch (end.kind) {
      case 'returned':
        return done({ json: end.json });
      case 'panicked':
        return refused(end.message);
      default:
        return refused('The context ended before it answered.');
    }
  }

  /** The call `id` ended as `end`; nothing where a stand-in asked it, which its runner answers. */
  returned(id: string, end: CallEnd): void {
    this.#asked.get(id)?.(end);
    this.#asked.delete(id);
  }

  /** The run is gone: every call still asked is unanswered. */
  lose(): void {
    for (const answer of this.#asked.values()) {
      answer({ kind: 'unanswered' });
    }
    this.#asked.clear();
  }
}
