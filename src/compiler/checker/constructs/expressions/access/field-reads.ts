/**
 * Recording how a field is read (§5.2, §10.2), by its name or by a key: one write for both, since
 * the type read on may hold a variable of the scope its target joined, which the record is written
 * again without once the scope settles (`BodyContext.keep`; a target is read as it stands,
 * `Chains.target`).
 */

import type { BodyContext } from '../../../contexts/body/body-context.ts';
import type { FieldRead, FieldReading } from '../../../surface/fields/checked-field.ts';

export function keepFieldRead(context: BodyContext, reading: FieldReading, read: FieldRead): void {
  context.keep(context.records.fieldReads, reading, read.on, (on) => ({ ...read, on }));
}
