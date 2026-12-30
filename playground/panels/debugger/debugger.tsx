/**
 * The debugger (docs/arch/playground.md, The record): where the whole stands, said once,
 * then what ran as a tree, and of what is selected its line, its values, its call stack and its
 * saves; last, the one switch of the pace.
 *
 * - **It reads, the session runs:** the pace is the session's, a replay the page's own
 *   (../../view/replay.ts), and the values are the statement record's, asked as the step
 *   moves.
 * - **Sections fold, and stay folded:** which is the page's own state.
 */

import { type RanBy, sameRan } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Pill, Tick } from '../../kit/blocks/badge.tsx';
import { Fold } from '../../kit/blocks/fold.tsx';
import { Text } from '../../kit/blocks/layout.tsx';
import { Row } from '../../kit/blocks/row.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { SourceView } from '../../kit/source/source-view.tsx';
import { functionName } from '../../kit/words/function-name.ts';
import { standingOf } from '../../kit/words/names.ts';
import { recordedWords } from '../../kit/words/recorded.ts';
import { fileOf, mayHaveMoved, siteWords } from '../../kit/words/sites.ts';
import { dayAndTime, yearOf } from '../../kit/words/times.ts';
import { type BaseSession, tell } from '../../view/base-session.ts';
import { errorsOf } from '../../view/build.ts';
import { canPace } from '../../view/pace.ts';
import { recordOf, useReplay } from '../../view/replay.ts';
import { savesOf } from '../../view/saves.ts';
import { awaitedWords } from '../shared/awaited.ts';
import { type Marks, replayMarks, standingMarks } from '../shared/line-marks.ts';
import { useSteps } from '../shared/record-asked.ts';
import { useSource } from '../shared/use-source.ts';
import { Contexts } from './contexts.tsx';
import { CallStack, Variables } from './frames.tsx';
import { shownFrame, standingPlace, useStack } from './stack-asked.ts';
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
  const errors = errorsOf(session.viewed.build);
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
          title={at === undefined ? 'The program' : `Line ${at.line}`}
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
  marks,
}: {
  readonly session: BaseSession;
  readonly module: string;
  readonly line: number;
  readonly marks: Marks;
}): ReactNode {
  const file = fileOf(module, session.viewed.build?.taken);
  const source = useSource(session, file);
  if (file === undefined || source === undefined) {
    return null;
  }
  const moved = mayHaveMoved(session.viewed);
  return (
    <Section name="source" title={`Source, ${file}${moved ? '. Lines may have moved' : ''}`}>
      <div className="px-2.5 py-2">
        <SourceView
          around={line}
          boxed={true}
          {...marks}
          old={moved}
          spans={source.spans}
          text={source.text}
        />
      </div>
    </Section>
  );
}

function Saves({
  session,
  ran,
}: {
  readonly session: BaseSession;
  readonly ran: RanBy;
}): ReactNode {
  const { viewed } = session;
  if ('start' in ran) {
    return null;
  }
  const saves = savesOf(viewed).filter(({ context }) => context === ran.context);
  const year = yearOf(viewed.clock ?? 0);
  return (
    <Section name="saves" title="Saves">
      {saves.length === 0 ? <Row title="None yet" tone="mute" /> : null}
      {saves
        .map((save, at) => ({ save, number: at + 1 }))
        .toReversed()
        .map(({ save, number }) => {
          const { site } = save;
          return (
            <Row
              end={dayAndTime(save.at, year)}
              key={number}
              mono={true}
              onPress={site === undefined ? undefined : () => session.openSource(site)}
              title={String(number)}
              value={site === undefined ? undefined : siteWords(site, viewed.build?.taken)}
            />
          );
        })}
    </Section>
  );
}

const PACE = {
  paused: 'Nothing passes. Forward lets one answer or timer through.',
  playing:
    'Answers pass as they come. The clock moves to the next timer when nothing waits for you.',
} as const;

function Pause({ session }: { readonly session: BaseSession }): ReactNode {
  const { run } = session.viewed;
  if (run === undefined || !canPace(session.viewed)) {
    return null;
  }
  return (
    <Section name="pause" title="Pause">
      <Row
        glyph={<Tick on={run.paused} />}
        onPress={() => tell(session, { kind: run.paused ? 'play' : 'pause' })}
        title="At every await"
        value="in the whole program"
      />
      <Row depth={1} title={run.paused ? PACE.paused : PACE.playing} tone="mute" wraps={true} />
    </Section>
  );
}

/** What the tree says while nothing has run, as the build and the run stand. */
function noneWords({ viewed }: BaseSession): string {
  if (viewed.build === undefined) {
    return 'Waiting for the first build';
  }
  if (viewed.build.taken === undefined) {
    return 'No build has worked yet';
  }
  return viewed.run?.refused === undefined ? 'Nothing has run yet' : 'Nothing could start';
}

/** Of what is selected, or replayed: its line, its values, its call stack, its saves. */
function Selected({
  session,
  ran,
}: {
  readonly session: BaseSession;
  readonly ran: RanBy;
}): ReactNode {
  const { viewed } = session;
  const replay = useReplay(viewed);
  const replayed = replay !== undefined && sameRan(replay.ran, ran) ? replay : undefined;
  const standing = standingOf(ran, viewed);
  // What a replay stands on has not returned yet.
  const returned =
    replayed === undefined && standing?.state === 'returned' && standing.returned !== undefined
      ? recordedWords(standing.returned)
      : undefined;
  const place =
    replayed === undefined
      ? standingPlace(standing, recordOf(viewed, ran)?.last)
      : { at: replayed.step };
  const stack = useStack(session, ran, place);
  const steps = useSteps(session, replayed);
  const frame = shownFrame(stack);
  const site = frame?.site;
  const { error } = standing ?? {};
  return (
    <>
      {site === undefined ? null : (
        <SourceAround
          line={site.line}
          marks={
            replayed === undefined
              ? standingMarks(viewed, site.module)
              : replayMarks(steps ?? [], site.module, awaitedWords(viewed))
          }
          module={site.module}
          session={session}
        />
      )}
      {error === undefined ? null : (
        <Section name="error" title="Why it failed">
          <div className="wrap-anywhere whitespace-pre-wrap px-3 py-2 font-mono text-[12.5px] text-ink">
            {`${error.message}\n${error.trace}`}
          </div>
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
        <Variables session={session} stack={stack} />
      </Section>
      <Section name="stack" title="Call stack">
        <CallStack session={session} stack={stack} />
      </Section>
      <Saves ran={ran} session={session} />
    </>
  );
}

export function Debugger({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed } = session;
  const replay = useReplay(viewed);
  const now = useNow(viewed.run?.busySince !== undefined);
  const status = statusOf(viewed, { replay, hasEditor: session.read === undefined, now });
  const ran = replay?.ran ?? viewed.selection;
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
