/**
 * The steps of a stream's record as the page asks them (docs/arch/playground.md, The record):
 * asked as they are needed, kept no longer than the record stands so, since it drops its oldest.
 */

import type { EventOf, RecordedStep } from '@istalang/ista/playground';
import type { BaseSession } from '../base-session.ts';

/**
 * The steps of `stream` from `from` to `to`, both among them, that the record still holds: in
 * order, and not always one after another, since a library's are let go before the person's.
 */
export type StepsRead = (
  stream: string,
  from: number,
  to: number,
) => Promise<readonly RecordedStep[]>;

/** Reads steps of the record through `command`; none where it is refused. */
const stepsRead =
  (command: BaseSession['command']): StepsRead =>
  async (stream, from, to) => {
    const answer = await command({ kind: 'steps', stream, from, to });
    return answer.kind === 'done' ? answer.result.steps : [];
  };

const wholes = new WeakMap<EventOf<'record'>, Promise<readonly RecordedStep[]>>();

/**
 * Every step `record` tells of, asked once for as long as it stands so, whoever reads it: a drag
 * comes to hundreds of places of one stream, and each asking its own sent the whole of it again.
 */
function wholeRecord(
  command: BaseSession['command'],
  record: EventOf<'record'>,
): Promise<readonly RecordedStep[]> {
  const known = wholes.get(record);
  if (known !== undefined) {
    return known;
  }
  const asked = stepsRead(command)(record.stream, 0, record.last);
  wholes.set(record, asked);
  // One that never arrived is asked again by the next to read it.
  asked.catch(() => wholes.delete(record));
  return asked;
}

/**
 * Reads steps as the page of `now` looks back: cut from the whole record of their stream, or asked
 * by themselves where the page has not heard of that far yet. At the present they are asked by
 * themselves too: what plays tells its record on, and would send the whole of it each time.
 */
export const stepsLooked =
  ({ command, now }: Pick<BaseSession, 'command' | 'now'>): StepsRead =>
  async (stream, from, to) => {
    const record = now.position === undefined ? undefined : now.records.get(stream);
    return record === undefined || record.last < to
      ? await stepsRead(command)(stream, from, to)
      : (await wholeRecord(command, record)).filter(({ step }) => step >= from && step <= to);
  };
