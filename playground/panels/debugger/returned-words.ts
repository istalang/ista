/**
 * What a start or a context returned, as Ista writes it (playground/README.md, Page rules).
 *
 * - **Read from its record where the record ends with it:** the value its function returned is
 *   there with its types, a struct by its name and a `Decimal` by its digits, which the JSON of a
 *   result does not say.
 * - **Else from its result:** a start's by the type its function returns, which the program's
 *   interface holds; a context's, which the interface doesn't list, as its JSON alone says.
 */

import type { ProgramInterface } from '@istalang/ista/interface';
import type { EventOf } from '@istalang/ista/playground';
import { type RanBy, streamOf, untyped } from '@istalang/ista/playground';
import { useAsked } from '../../kit/session/use-asked.ts';
import { recordedWords } from '../../kit/words/recorded.ts';
import { written } from '../../kit/words/values.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { recordOf } from '../../view/replay.ts';
import { futureWords } from '../shared/awaited.ts';

type Returned = EventOf<'start'> | EventOf<'context'>;

/** What `ran` returned, by its result alone; undefined while it has not. */
export function resultWords(
  ran: Returned,
  described: ProgramInterface | undefined,
): string | undefined {
  if (ran.state !== 'finished' || ran.result === undefined) {
    return;
  }
  const start =
    ran.kind === 'start' ? described?.starts.find(({ key }) => key === ran.function) : undefined;
  // The program wrote it: its types as written.
  return written(
    ran.result,
    start === undefined || described === undefined
      ? untyped
      : { schema: start.result.schema, types: described.types.write },
  );
}

/** What `standing`, the standing of `ran`, returned; undefined while it has not. */
export function useReturned(
  session: Pick<BaseSession, 'command' | 'viewed' | 'manifest'>,
  ran: RanBy,
  standing: Returned | undefined,
): string | undefined {
  const { command, viewed } = session;
  const fromResult = standing && resultWords(standing, session.manifest);
  const last = fromResult === undefined ? undefined : recordOf(viewed, ran)?.last;
  const stream = streamOf(ran);
  const ending = useAsked(
    last === undefined ? undefined : `${viewed.run?.run}:${stream}:returned:${last}`,
    async () => {
      if (last === undefined) {
        return;
      }
      const answer = await command({ kind: 'steps', stream, from: last, to: last });
      return answer.kind === 'done' ? answer.result.steps[0] : undefined;
    },
  );
  return ending?.kind === 'return' ? recordedWords(ending.value, futureWords(viewed)) : fromResult;
}
