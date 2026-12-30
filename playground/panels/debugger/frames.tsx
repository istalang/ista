/**
 * The debugger's reading of the statement record (docs/arch/playground.md, The record): the
 * values of the frame the program, or a replay, stands in, and the call stack above it. A frame
 * of the person's code leads to its line; a library's has none.
 */

import type { VariablesAnswer } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Row } from '../../kit/blocks/row.tsx';
import { functionName } from '../../kit/words/function-name.ts';
import { recordedWords } from '../../kit/words/recorded.ts';
import { mayHaveMoved, siteWords } from '../../kit/words/sites.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { awaitedWords } from '../shared/awaited.ts';
import { shownFrame } from './stack-asked.ts';

const NONE = 'None';
const NO_RECORD = 'Nothing is recorded of it yet';

export function Variables({
  session,
  stack,
}: {
  readonly session: BaseSession;
  readonly stack: VariablesAnswer | undefined;
}): ReactNode {
  const frame = shownFrame(stack);
  const awaited = awaitedWords(session.viewed);
  if (frame === undefined) {
    return <Row title={NO_RECORD} tone="mute" />;
  }
  if (frame.variables.length === 0) {
    return <Row title={NONE} tone="mute" />;
  }
  return frame.variables.map(({ name, value }) => (
    <Row
      key={name}
      mono={true}
      title={`${name}:`}
      tone="wait"
      value={recordedWords(value, awaited)}
    />
  ));
}

export function CallStack({
  session,
  stack,
}: {
  readonly session: BaseSession;
  readonly stack: VariablesAnswer | undefined;
}): ReactNode {
  const frames = stack?.stack ?? [];
  if (frames.length === 0) {
    return <Row title={NO_RECORD} tone="mute" />;
  }
  const shown = shownFrame(stack);
  const old = mayHaveMoved(session.viewed);
  return frames.map(({ frame, function: name, library, site }) =>
    site === undefined ? (
      <Row
        end={library ? 'library' : ''}
        key={frame}
        mono={true}
        title={functionName(name)}
        tone="mute"
      />
    ) : (
      <Row
        end={siteWords(site, session.viewed.build?.taken)}
        endTone={old ? 'mute' : 'wait'}
        isCurrent={frame === shown?.frame}
        key={frame}
        mono={true}
        onPress={() => session.openSource(site)}
        title={functionName(name)}
      />
    ),
  );
}
