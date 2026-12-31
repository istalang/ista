/**
 * Questions to the record, each asked once for as long as the page's view stands as it does,
 * whoever asks: the debugger shows the stack a step may leave, the timeline asks it for the step.
 */

import type { Answered, CommandOf, Viewed } from '@istalang/ista/playground';
import type { BaseSession } from '../base-session.ts';

/** The questions to the record, which change nothing. */
type Question = 'steps' | 'variables';

const answers = new WeakMap<Viewed, Map<string, Promise<Answered<Question>>>>();

/** The answer to `question`, asked by whoever asks it first of the view `now`. */
export function askedOnce<Kind extends Question>(
  { command, now }: Pick<BaseSession, 'command' | 'now'>,
  question: CommandOf<Kind>,
): Promise<Answered<Kind>> {
  const asked = answers.get(now) ?? new Map<string, Promise<Answered<Question>>>();
  answers.set(now, asked);
  const key = JSON.stringify(question);
  const answer = asked.get(key) ?? command(question as CommandOf<Question>);
  asked.set(key, answer);
  // One that never arrived is asked again by the next to ask it.
  answer.catch(() => asked.delete(key));
  // A question of its kind is answered as its kind is.
  return answer as Promise<Answered<Kind>>;
}
