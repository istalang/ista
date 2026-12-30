/**
 * What a start or a context returned, as Ista writes it (playground/README.md, Page rules): a
 * start's by the type its function returns, which the program's interface holds. The interface
 * lists the starts alone, so a context's result is written as its JSON alone says; a context at
 * rest has no JSON of what its call returned, and is written as its record tells it.
 */

import type { ProgramInterface } from '@istalang/ista/interface';
import type { EventOf } from '@istalang/ista/playground';
import { untyped } from '@istalang/ista/playground';
import { recordedWords } from '../../kit/words/recorded.ts';
import { written } from '../../kit/words/values.ts';

type Returned = EventOf<'start'> | EventOf<'context'>;

/** What `ran` returned; undefined while it has not, or returned in a replay's past. */
export function returnedWords(
  ran: Returned,
  described: ProgramInterface | undefined,
): string | undefined {
  if (ran.state !== 'returned') {
    return;
  }
  if (ran.result === undefined) {
    return ran.returned === undefined ? undefined : recordedWords(ran.returned);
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
