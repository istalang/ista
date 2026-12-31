/**
 * The debugger's reading of the statement record (docs/arch/playground.md, The record): the
 * values of the frame the program, or a replay, stands in, and the call stack above it. A frame
 * standing on a line leads to it, a library's too, the std's among them, which is muted
 * and says whose it is, as one with no line does, a host's. A job's stack ends at the block it
 * was delegated: under it is the line of the `delegate` that asked for it, the person's own
 * (the canvas, A job's work).
 */

import {
  type FrameShown,
  functionName,
  isOfLibrary,
  modulePath,
  type Site,
} from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Row } from '../../../kit/blocks/row.tsx';
import { libraryWords } from '../../../kit/words/library-words.ts';
import { recordedTree } from '../../../kit/words/recorded.ts';
import { mayHaveMoved, siteWords } from '../../../kit/words/sites.ts';
import { type Written, wordsOf } from '../../../kit/words/written.ts';
import { futureWords } from '../../../view/awaited/awaited.ts';
import type { BaseSession } from '../../../view/base-session.ts';
import type { StackShown } from '../../../view/history/stack-there.ts';
import { shownFrame } from './frame-shown.ts';
import { ValueRows } from './value-rows.tsx';

const NONE = 'None';
/** What the row of a job's `delegate` says beside its function. */
const DELEGATED = 'delegated here';

interface Named {
  readonly name: string;
  readonly written: Written;
}

/**
 * The variables of `frame` as written, one of a name another has left out where it reads the
 * same: a name bound again in a `match` or a block holds what the outer one holds.
 */
function variablesOf(frame: FrameShown, futures: ReturnType<typeof futureWords>): Named[] {
  const all = frame.variables.map(({ name, value }) => ({
    name,
    written: recordedTree(value, futures),
  }));
  const said = (each: Named): string => `${each.name}: ${wordsOf(each.written)}`;
  return all.filter((each, at) => all.findIndex((other) => said(other) === said(each)) === at);
}

export function Variables({
  session,
  stack,
  none,
}: {
  readonly session: BaseSession;
  readonly stack: StackShown | undefined;
  /** What to say with no stack: that nothing is recorded yet, or that its steps are gone. */
  readonly none: string;
}): ReactNode {
  const frame = shownFrame(stack);
  if (frame === undefined) {
    return <Row title={none} tone="mute" />;
  }
  const variables = variablesOf(frame, futureWords(session.there));
  if (variables.length === 0) {
    return <Row title={NONE} tone="mute" />;
  }
  return <ValueRows under={frame.function} values={variables} />;
}

export function CallStack({
  session,
  stack,
  none,
  delegatedAt,
}: {
  readonly session: BaseSession;
  readonly stack: StackShown | undefined;
  /** What to say with no stack: that nothing is recorded yet, or that its steps are gone. */
  readonly none: string;
  /** Of a job's stack, the line of the `delegate` that asked for it: what its stack ends at. */
  readonly delegatedAt?: Site | undefined;
}): ReactNode {
  const frames = stack?.stack ?? [];
  if (frames.length === 0) {
    return <Row title={none} tone="mute" />;
  }
  const shown = shownFrame(stack);
  const old = mayHaveMoved(session.now);
  const delegate =
    delegatedAt === undefined ? null : (
      <Row
        end={siteWords(delegatedAt, session.build?.taken)}
        endTone={old ? 'mute' : 'wait'}
        key="delegate"
        mono={true}
        onPress={() => session.openSource(delegatedAt)}
        title={functionName(delegatedAt.function)}
        value={DELEGATED}
      />
    );
  const rows = frames.map(({ frame, function: name, site }) =>
    site === undefined ? (
      <Row
        end={isOfLibrary(name) ? libraryWords(modulePath(name), session.manifest) : ''}
        key={frame}
        mono={true}
        title={functionName(name)}
        tone="mute"
      />
    ) : (
      <Row
        end={siteWords(site, session.build?.taken)}
        endTone={old || isOfLibrary(site.module) ? 'mute' : 'wait'}
        isCurrent={frame === shown?.frame}
        key={frame}
        mono={true}
        onPress={() => session.openSource(site)}
        title={functionName(name)}
        tone={isOfLibrary(site.module) ? 'mute' : 'plain'}
        value={isOfLibrary(site.module) ? libraryWords(site.module, session.manifest) : undefined}
      />
    ),
  );
  return [...rows, delegate];
}
