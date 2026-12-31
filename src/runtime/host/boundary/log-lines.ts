/**
 * A log record (§19.2 `log`) as whatever runs a program writes it: one line of canonical JSON, its
 * time as ISO 8601 text, as a `Time` writes it (JavaScript's `Date.toJSON`), so `ista run`'s error
 * stream, `ista test`'s failures and a standalone build's own run read alike (§17.3, §18). A time
 * no `Date` holds stays its milliseconds. Its run is named as `instance`, which reads a log by it.
 */

import { encodeJson } from '../../../definition/formats/codec.ts';
import type { LogRecord } from '../../instance-state.ts';

/** `record` as one line of JSON, without its line break. */
export function logLine({ by, ...record }: LogRecord): string {
  const date = new Date(Number(record.time));
  const time = Number.isNaN(date.getTime()) ? record.time : date.toISOString();
  return encodeJson({ instance: by.name, ...record, time });
}
