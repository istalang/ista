/**
 * The calls into contexts a session makes for a page (docs/arch/playground-plugins.md): one a
 * page asked into a running context, answered when its context is, with what it gave, or refused
 * as it panicked or as its run ended first; and one that makes the context a start runs in, whose
 * end is nobody's answer, but for a panic that kept the context from ever being told.
 */

import type { Answered, CommandOf } from '../../protocol/page-commands.ts';
import type { StartedBy } from '../../protocol/ran-by.ts';
import type { Told } from '../../protocol/runner/runner-told.ts';
import { done, refused } from '../commands/command-answers.ts';
import type { RunnerLink } from '../runner-link.ts';
import type { StartsAndContexts } from './starts-and-contexts.ts';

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

  /**
   * Calls `call` on the runner `link` holds, making its context for the start `by` asked.
   * `standing` is told who asked, and what the call panicked with, which is the context's
   * failure where the runtime told nothing of it.
   */
  make(
    link: RunnerLink,
    call: Omit<CommandOf<'call'>, 'kind'>,
    by: StartedBy,
    standing: Pick<StartsAndContexts, 'contextStartedBy' | 'neverBegan'>,
  ): void {
    this.#count += 1;
    const id = `start#${this.#count}`;
    standing.contextStartedBy(call.context, by);
    this.#asked.set(id, (end) => {
      if (end.kind === 'panicked') {
        standing.neverBegan(call.context, end.message);
      }
    });
    link.turn({ kind: 'call', id, ...call, makes: true });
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
