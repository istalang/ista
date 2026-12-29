/**
 * What a call was answered with, as Ista writes it (docs/work/playground/design.md §10): the
 * stand-in's own words for it where it gave some, else the value by the type the extern returns.
 */

import type { ProgramInterface } from '@istalang/ista/interface';
import type { EventOf } from '@istalang/ista/playground';
import { written } from '../../kit/words/values.ts';
import { externOf } from '../shared/call-values.ts';

/** What `call` was answered with; undefined while it has no answer. */
export function outcomeWords(
  call: EventOf<'call'>,
  described: ProgramInterface | undefined,
): string | undefined {
  const { outcome } = call;
  if (outcome === undefined) {
    return undefined;
  }
  if (outcome.kind === 'crash') {
    return `crashed: ${outcome.message}`;
  }
  // The program reads it: its types as read.
  const schema = externOf(call, described)?.result.schema ?? {};
  return (
    call.words?.result ?? written(outcome.json, { schema, types: described?.types.read ?? {} })
  );
}
