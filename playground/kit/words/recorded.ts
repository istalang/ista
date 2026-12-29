/**
 * A value as the statement record shows it (docs/work/playground/contracts.md §4), in the page's
 * words. The one place that reads one: until the record's own type is the protocol's
 * (`RecordedValue` is named by its meaning alone today), a value is written as its JSON says.
 */

import type { RecordedValue } from '@istalang/ista/playground';
import { writtenValue } from './values.ts';

export function recordedWords(value: RecordedValue): string {
  return writtenValue(value);
}
