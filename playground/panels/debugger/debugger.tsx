/**
 * The debugger (docs/arch/playground.md, The record): where the whole stands, said once,
 * then what ran as a tree, and of what is selected its values, its call stack and its saves; last,
 * what stops it: the pace's one switch, and the breakpoints. Its line is shown where the code is,
 * beside the panels.
 *
 * - **It reads, the session runs:** the pace is the session's, the position looked at the
 *   page's own (../../view/history/position.ts), and the values are the statement record's, asked as
 *   the position moves.
 * - **What is selected is read as it stood at the position;** with nothing selected, what the
 *   position is in.
 * - **Sections fold, and stay folded:** which is the page's own state.
 * - **Its head holds the run's buttons,** the timeline's, smaller: the run is stepped from where
 *   its values are read.
 */

import type { RanBy } from '@istalang/ista/playground';
import { functionName } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Pill, Tick } from '../../kit/blocks/badge.tsx';
import { Section } from '../../kit/blocks/fold/fold.tsx';
import { Panel, Text } from '../../kit/blocks/layout.tsx';
import { Row } from '../../kit/blocks/row.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { standingOf } from '../../kit/words/names.ts';
import { recordedWords } from '../../kit/words/recorded.ts';
import { type BaseSession, tell } from '../../view/base-session.ts';
import { buildStanding } from '../../view/build.ts';
import { intoLibrariesKey, lookedAt } from '../../view/history/position.ts';
import { useStackThere } from '../../view/history/stack-there.ts';
import { stoodThen } from '../../view/history/stood-then.ts';
import { playOn } from '../../view/pace/breakpoints.ts';
import { RunButtons } from '../../view/pace/controls/run-buttons.tsx';
import { canChoosePause } from '../../view/pace/pace.ts';
import { Breakpoints } from './breakpoints.tsx';
import { Contexts } from './contexts.tsx';
import { Failure } from './failure.tsx';
import { shownFrame } from './frames/frame-shown.ts';
import { CallStack, Variables } from './frames/frames.tsx';
import { Stops } from './saves.tsx';
import { statusOf } from './status.ts';
import { useNow } from './use-now.ts';

const PAUSED = 'Nothing passes until you step or play.';

function Pause({ session }: { readonly session: BaseSession }): ReactNode {
  const { run } = session.now;
  const isOver = run?.life === 'ended';
  // Over, the choice is the next run's: nothing is looked at again and nothing plays on, so the
  // pace alone is told.
  const play = () => (isOver ? tell(session, { kind: 'play' }) : playOn(session));
  return (
    <Section name="debugger:pause" title="Pause">
      {run === undefined || !canChoosePause(session.now) ? null : (
        <>
          <Row
            glyph={<Tick on={run.paused} />}
            onPress={() => (run.paused ? play() : tell(session, { kind: 'pause' }))}
            title="At every await"
            value="in the whole program"
          />
          {run.paused && !isOver ? (
            <Row depth={1} fit="wholeTitle" title={PAUSED} tone="mute" />
          ) : null}
        </>
      )}
      <Breakpoints session={session} />
    </Section>
  );
}

/** What the tree says while nothing has run, as the build and the run stand. */
function noneWords({ build, now }: BaseSession): string {
  const { kind } = buildStanding(build);
  if (kind === 'compiling') {
    return 'Waiting for the first build';
  }
  if (kind === 'broken') {
    return 'No build has worked yet';
  }
  return now.run?.refused === undefined ? 'Nothing has run yet' : 'Nothing could start';
}

/** A context saves where it stops; a start saves nothing. */
const SAVES = 'Saves';
const AWAITS = 'Awaits, not saved';
const NOT_BEGUN = 'It had not begun yet at this moment';
const NO_LINE = 'It had run no line yet at this moment';

/** Why nothing is read of what stood as `then` says; undefined where a step of it is. */
function nothingThen(then: ReturnType<typeof stoodThen> | undefined): string | undefined {
  if (then === undefined || then.place !== undefined) {
    return;
  }
  return then.began ? NO_LINE : NOT_BEGUN;
}

/** Of what is selected, as it stands or as it stood at the position: its values, stack, stops. */
function Selected({
  session,
  ran,
}: {
  readonly session: BaseSession;
  readonly ran: RanBy;
}): ReactNode {
  const { now } = session;
  const looked = lookedAt(now);
  const standing = standingOf(ran, now);
  const then = looked && stoodThen(now, looked, ran);
  // What is looked at in the past has not returned or failed yet.
  const standsNow = then === undefined ? standing : undefined;
  const returned =
    standsNow?.state === 'returned' && standsNow.returned !== undefined
      ? recordedWords(standsNow.returned)
      : undefined;
  const { stack, none } = useStackThere(session, ran, then && { place: then.place });
  const nothing = nothingThen(then);
  const frame = shownFrame(stack);
  const { error } = standsNow ?? {};
  return (
    <>
      {error === undefined ? null : (
        <Section name="debugger:error" title="Why it failed">
          <Failure error={error} session={session} />
        </Section>
      )}
      {returned === undefined ? null : (
        <Section name="debugger:returned" title="What it returned">
          <Row mono={true} title="returned:" tone="wait" value={returned} />
        </Section>
      )}
      <Section
        name="debugger:variables"
        title={frame === undefined ? 'Variables' : `Variables of ${functionName(frame.function)}`}
      >
        {nothing === undefined ? (
          <Variables none={none} session={session} stack={stack} />
        ) : (
          <Row title={nothing} tone="mute" />
        )}
      </Section>
      <Section name="debugger:stack" title="Call stack">
        {nothing === undefined ? (
          <CallStack none={none} session={session} stack={stack} />
        ) : (
          <Row title={nothing} tone="mute" />
        )}
      </Section>
      <Section name="debugger:stops" title={'start' in ran ? AWAITS : SAVES}>
        <Stops ran={ran} session={session} />
      </Section>
    </>
  );
}

export function Debugger({ session }: { readonly session: BaseSession }): ReactNode {
  const { now } = session;
  const looked = lookedAt(now);
  const time = useNow(now.run?.busySince !== undefined);
  const [intoLibraries] = usePageState(intoLibrariesKey, false);
  const status = statusOf(now, {
    looked,
    now: time,
    intoLibraries,
  });
  const ran = session.selection ?? looked?.ran;
  return (
    <Panel buttons={<RunButtons size="head" />} of="sections" title="Debugger">
      <div className="flex flex-col items-center gap-2 px-3.5 py-3 text-center empty:hidden">
        {status.pill === undefined ? null : (
          <Pill tone={status.pill.tone}>{status.pill.words}</Pill>
        )}
        {status.message === undefined ? null : <Text>{status.message}</Text>}
      </div>
      <Section name="debugger:contexts" title="Contexts">
        <Contexts none={noneWords(session)} session={session} />
      </Section>
      {ran === undefined ? null : <Selected ran={ran} session={session} />}
      <Pause session={session} />
    </Panel>
  );
}
