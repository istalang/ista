/**
 * The steps of a stream's record as the page asks them (docs/arch/playground.md, The record):
 * asked as they are needed, kept no longer than the record stands so, since it drops its oldest.
 */

import { type EventOf, type RecordedStep, resultOf } from '@istalang/ista/playground';
import type { BaseSession } from '../base-session.ts';
import { askedOnce } from './asked-once.ts';

/**
 * The steps of `stream` from `from` to `to`, both among them, that the record still holds: in
 * order, and not always one after another, since a library's are let go before the person's.
 */
export type StepsRead = (
  stream: string,
  from: number,
  to: number,
) => Promise<readonly RecordedStep[]>;

type Asking = Pick<BaseSession, 'command' | 'now'>;

/** Reads steps of the record; none where it is refused. */
const stepsRead =
  (session: Asking): StepsRead =>
  async (stream, from, to) =>
    resultOf(await askedOnce(session, { kind: 'steps', stream, from, to }))?.steps ?? [];

const wholes = new WeakMap<EventOf<'record'>, Promise<readonly RecordedStep[]>>();

/**
 * Every step `record` tells of, asked once for as long as it stands so, whoever reads it: a drag
 * comes to hundreds of places of one stream, and each asking its own sent the whole of it again.
 */
function wholeRecord(session: Asking, record: EventOf<'record'>): Promise<readonly RecordedStep[]> {
  const known = wholes.get(record);
  if (known !== undefined) {
    return known;
  }
  const asked = stepsRead(session)(record.stream, 0, record.last);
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
  (session: Asking): StepsRead =>
  async (stream, from, to) => {
    const { position, records } = session.now;
    const record = position === undefined ? undefined : records.get(stream);
    return record === undefined || record.last < to
      ? await stepsRead(session)(stream, from, to)
      : (await wholeRecord(session, record)).filter(({ step }) => step >= from && step <= to);
  };
