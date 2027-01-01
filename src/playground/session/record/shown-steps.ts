/**
 * A step and a frame of the record as a page reads them (protocol/record/record-protocol.ts),
 * their numbers named (named.ts) and their values read (shown-values.ts).
 *
 * **One walk of a step** (`outlined`): what a step is of and where it stands is said once, for a
 * step read whole and for the outline a session steps by (history/steps/stands.ts), which is the
 * same step with its values left out.
 */

import type { RecordNames } from '../../build/record-names.ts';
import type { StepOutline } from '../../history/steps/stands.ts';
import type {
  FrameShown,
  RecordedField,
  RecordedStep,
} from '../../protocol/record/record-protocol.ts';
import type { FrameHeld } from '../../record/calls-held.ts';
import type { StepRead } from '../../record/steps-read.ts';
import {
  frameSite,
  functionName,
  functionNamed,
  standSite,
  statementSite,
  variableName,
} from './named.ts';
import { type Reading, readValue } from './shown-values.ts';

/** `read` with its values left out: what a step goes by. Nothing is placed with no build's names. */
export function outlined(
  { step, event, function: called, writtenIn }: StepRead,
  names: RecordNames | undefined,
): StepOutline {
  const at = { step, frame: event.frame };
  switch (event.kind) {
    case 'call': {
      const written =
        names === undefined || writtenIn === undefined || event.at === undefined
          ? undefined
          : standSite(names, writtenIn, event.at);
      return {
        ...at,
        kind: 'call',
        parent: event.parent,
        function: functionNamed(names, event.function),
        ...(written === undefined ? {} : { site: written }),
      };
    }
    case 'statement': {
      const isNamed = names !== undefined && called !== undefined;
      return {
        ...at,
        kind: 'statement',
        site: isNamed ? statementSite(names, called, event.at) : undefined,
      };
    }
    default:
      return { ...at, kind: event.kind };
  }
}

/** `read` as a page steps through it. */
export function stepRead(read: StepRead, reading: Reading): RecordedStep {
  const { names } = reading;
  const { event, function: called, changed, over } = read;
  const outline = outlined(read, names);
  if (outline.kind === 'call' && event.kind === 'call') {
    return {
      ...outline,
      inputs: event.inputs?.map((input) => readValue(input, reading)),
    };
  }
  if (outline.kind === 'statement') {
    return {
      ...outline,
      changed:
        called === undefined
          ? []
          : changed.map(
              ({ variable, value }): RecordedField => ({
                name: variableName(names, called, variable),
                value: readValue(value, reading),
              }),
            ),
      ...(over === undefined ? {} : { over }),
    };
  }
  return event.kind === 'return'
    ? { ...outline, kind: 'return', value: readValue(event.value, reading) }
    : { ...outline, kind: 'unwound' };
}

/** `held` as a page shows a frame of a stack. */
export function frameRead(held: FrameHeld, reading: Reading): FrameShown {
  const { names } = reading;
  return {
    frame: held.frame,
    function: functionName(names, held.function),
    site:
      held.at === undefined
        ? undefined
        : frameSite(names, held.function, { at: held.at, wrote: held.wrote }),
    variables: [...held.variables]
      .sort(([first], [second]) => first - second)
      .map(([variable, value]) => ({
        name: variableName(names, held.function, variable),
        value: readValue(value, reading),
      })),
  };
}
