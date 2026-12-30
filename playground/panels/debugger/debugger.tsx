/**
 * The debugger (docs/arch/playground.md, The record): where the whole stands, said once,
 * then what ran as a tree, and of what is selected its line, its values, its call stack and its
 * saves; last, what stops it: the pace's one switch, and the breakpoints.
 *
 * - **It reads, the session runs:** the pace is the session's, the position looked at the
 *   page's own (../../view/history/position.ts), and the values are the statement record's, asked as
 *   the position moves.
 * - **What is selected is read as it stood at the position;** with nothing selected, what the
 *   position is in.
 * - **Sections fold, and stay folded:** which is the page's own state.
 */

import type { RanBy } from '@istalang/ista/playground';
import { functionName } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Pill, Tick } from '../../kit/blocks/badge.tsx';
import { Fold } from '../../kit/blocks/fold.tsx';
import { Text } from '../../kit/blocks/layout.tsx';
import { Row } from '../../kit/blocks/row.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { SourceView } from '../../kit/source/source-view.tsx';
import { libraryOfFile } from '../../kit/words/library-words.ts';
import { standingOf } from '../../kit/words/names.ts';
import { recordedWords } from '../../kit/words/recorded.ts';
import { fileOf, lineWords } from '../../kit/words/sites.ts';
import { type BaseSession, tell } from '../../view/base-session.ts';
import { buildStanding, errorsOf } from '../../view/build.ts';
import { type CodeLooked, useCodeLooked } from '../../view/history/code-looked.ts';
import { marksIn } from '../../view/history/line-marks.ts';
import { intoLibrariesKey, lookedAt } from '../../view/history/position.ts';
import {
  type StackPlace,
  stoodThen,
  useStack,
  useStoodPlace,
} from '../../view/history/stack-asked.ts';
import { playOn } from '../../view/pace/breakpoints.ts';
import { canPace } from '../../view/pace/pace.ts';
import { useMargin } from '../shared/use-margin.ts';
import { useSource } from '../shared/use-source.ts';
import { Breakpoints } from './breakpoints.tsx';
import { Contexts } from './contexts.tsx';
import { Failure } from './failure.tsx';
import { shownFrame, standingPlace } from './frames/frame-shown.ts';
import { CallStack, Variables } from './frames/frames.tsx';
import { NO_RECORD, READING, recordOf, STEPS_GONE, wasTold } from './record-of.ts';
import { Stops } from './saves.tsx';
import { statusOf } from './status.ts';
import { useNow } from './use-now.ts';

function Section({
  name,
  title,
  children,
}: {
  /** What its folding is kept by. */
  readonly name: string;
  readonly title: string;
  readonly children: ReactNode;
}): ReactNode {
  const [isFolded, setFolded] = usePageState(`debugger:folded:${name}`, false);
  return (
    <Fold isOpen={!isFolded} onToggle={() => setFolded(!isFolded)} strong={true} title={title}>
      {children}
    </Fold>
  );
}

function Errors({ session }: { readonly session: BaseSession }): ReactNode {
  const errors = errorsOf(session.now.build);
  if (errors.length === 0 || session.read === undefined) {
    return null;
  }
  return (
    <Section name="errors" title={`Errors in your code, ${errors.length}`}>
      {errors.map(({ message, at }) => (
        <Row
          end={at === undefined ? '' : 'Open'}
          endTone="wait"
          key={`${at?.path}:${at?.line}:${at?.column}:${message}`}
          onPress={at === undefined ? undefined : () => session.openSource(at)}
          title={at === undefined ? 'The program' : lineWords(at.path, at.line)}
          tone="fail"
          value={message}
        />
      ))}
    </Section>
  );
}

/** The lines around where what is selected stands, where the page shows source read only. */
function SourceAround({
  session,
  module,
  line,
  code,
}: {
  readonly session: BaseSession;
  readonly module: string;
  readonly line: number;
  readonly code: CodeLooked;
}): ReactNode {
  const build = session.now.build?.taken;
  const file = fileOf(module, build);
  const library = libraryOfFile(module, build);
  const source = useSource(session, file);
  const margin = useMargin(session, module, source?.text);
  if (file === undefined || source === undefined) {
    return null;
  }
  const whose = library === undefined ? '' : `, ${library}`;
  const moved = code.old ? '. Lines may have moved' : '';
  return (
    <Section name="source" title={`Source, ${file}${whose}${moved}`}>
      <div className="px-2.5 py-2">
        <SourceView
          around={line}
          boxed={true}
          {...marksIn(code.marks, module)}
          {...margin}
          old={code.old}
          spans={source.spans}
          text={source.text}
        />
      </div>
    </Section>
  );
}

const PACE = {
  paused: 'Nothing passes until you step or play.',
  playing:
    'Answers pass as they come. The clock moves to the next timer when nothing waits for you.',
} as const;

function Pause({ session }: { readonly session: BaseSession }): ReactNode {
  const { run } = session.now;
  return (
    <Section name="pause" title="Pause">
      {run === undefined || !canPace(session.now) ? null : (
        <>
          <Row
            glyph={<Tick on={run.paused} />}
            onPress={() => (run.paused ? playOn(session) : tell(session, { kind: 'pause' }))}
            title="At every await"
            value="in the whole program"
          />
          <Row
            depth={1}
            fit="wholeTitle"
            title={run.paused ? PACE.paused : PACE.playing}
            tone="mute"
          />
        </>
      )}
      <Breakpoints session={session} />
    </Section>
  );
}

/** What the tree says while nothing has run, as the build and the run stand. */
function noneWords({ now }: BaseSession): string {
  const { kind } = buildStanding(now.build);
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

/**
 * What is said where the record holds no stack at `place`: a step it passed was dropped, one it has
 * not reached is to come.
 */
function noStackWords(record: ReturnType<typeof recordOf>, place: StackPlace | undefined): string {
  const isGone = place !== undefined && 'at' in place && wasTold(record, place.at);
  return isGone ? STEPS_GONE : NO_RECORD;
}

/** The stack of `ran` as it stands, or as it stood `then`; and what is said with none to show. */
function useStackThere(
  session: BaseSession,
  ran: RanBy,
  then: ReturnType<typeof stoodThen> | undefined,
) {
  const { now } = session;
  const record = recordOf(now, ran);
  const stood = useStoodPlace(session, ran, then?.place);
  const place = then === undefined ? standingPlace(standingOf(ran, now), record?.last) : stood?.at;
  const stack = useStack(session, ran, place);
  const isAsked =
    place === undefined ? then?.place !== undefined && stood === undefined : stack === undefined;
  return { stack, none: isAsked ? READING : noStackWords(record, place) };
}

/** Of what is selected, as it stands or as it stood at the position: its line, values, stack, stops. */
function Selected({
  session,
  ran,
}: {
  readonly session: BaseSession;
  readonly ran: RanBy;
}): ReactNode {
  const { now } = session;
  const looked = lookedAt(now);
  const code = useCodeLooked(session);
  const standing = standingOf(ran, now);
  const then = looked && stoodThen(now, looked, ran);
  // What is looked at in the past has not returned or failed yet.
  const standsNow = then === undefined ? standing : undefined;
  const returned =
    standsNow?.state === 'returned' && standsNow.returned !== undefined
      ? recordedWords(standsNow.returned)
      : undefined;
  const { stack, none } = useStackThere(session, ran, then);
  const nothing = nothingThen(then);
  const frame = shownFrame(stack);
  const site = frame?.site;
  const { error } = standsNow ?? {};
  return (
    <>
      {site === undefined ? null : (
        <SourceAround code={code} line={site.line} module={site.module} session={session} />
      )}
      {error === undefined ? null : (
        <Section name="error" title="Why it failed">
          <Failure error={error} session={session} />
        </Section>
      )}
      {returned === undefined ? null : (
        <Section name="returned" title="What it returned">
          <Row mono={true} title="returned:" tone="wait" value={returned} />
        </Section>
      )}
      <Section
        name="variables"
        title={frame === undefined ? 'Variables' : `Variables of ${functionName(frame.function)}`}
      >
        {nothing === undefined ? (
          <Variables none={none} session={session} stack={stack} />
        ) : (
          <Row title={nothing} tone="mute" />
        )}
      </Section>
      <Section name="stack" title="Call stack">
        {nothing === undefined ? (
          <CallStack none={none} session={session} stack={stack} />
        ) : (
          <Row title={nothing} tone="mute" />
        )}
      </Section>
      <Section name="stops" title={'start' in ran ? AWAITS : SAVES}>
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
    hasEditor: session.read === undefined,
    now: time,
    intoLibraries,
  });
  const ran = now.selection ?? looked?.ran;
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <div className="flex flex-col items-center gap-2 px-3.5 py-3 text-center empty:hidden">
        {status.pill === undefined ? null : (
          <Pill tone={status.pill.tone}>{status.pill.words}</Pill>
        )}
        {status.message === undefined ? null : <Text>{status.message}</Text>}
      </div>
      <Errors session={session} />
      <Section name="contexts" title="Contexts">
        <Contexts none={noneWords(session)} session={session} />
      </Section>
      {ran === undefined ? null : <Selected ran={ran} session={session} />}
      <Pause session={session} />
    </div>
  );
}
