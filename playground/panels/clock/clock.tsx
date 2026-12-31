/**
 * Clock (docs/arch/playground.md, Pacing): the program's time, which a person moves forward,
 * by an amount or to a date, and the timers waiting for it.
 *
 * - **Time only moves forward,** and the session moves it: the panel sends where to, and says a
 *   refusal beside the field.
 * - **Playing, due timers go off by themselves;** paused, the ones moved past are due and held
 *   until a step lets each through, which the panel says under the list.
 * - **A timer leads to the line that made it,** where the record told, which a `select` awaiting it
 *   lines later is not; a build that records nothing leaves the line that waits.
 * - Times are typed and shown in the person's own zone (kit/words/times.ts).
 */

import { refusalOf, streamOf, thrownMessage } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Badge } from '../../kit/blocks/badge.tsx';
import { Button } from '../../kit/blocks/button.tsx';
import { Labelled, TextInput } from '../../kit/blocks/field.tsx';
import { Actions, Card, Heading, Text } from '../../kit/blocks/layout.tsx';
import { RanLink, SiteLink } from '../../kit/blocks/links.tsx';
import { Item, List } from '../../kit/blocks/lists/list.tsx';
import { ScopedList } from '../../kit/blocks/lists/scoped-list.tsx';
import { Segmented } from '../../kit/blocks/segmented.tsx';
import { usePageState } from '../../kit/page-state.ts';
import {
  aheadWords,
  dayAndTime,
  durations,
  TIME_TYPED_FORM,
  timeTyped,
  yearOf,
} from '../../kit/words/times.ts';
import { type BaseSession, isOverThere, tell } from '../../view/base-session.ts';
import { hasRan } from '../../view/ran.ts';
import type { TimerDue } from '../../view/timers.ts';
import { PlacePanel } from '../shared/place-panel.tsx';
import { DUE_HELD } from '../shared/standing-words.ts';
import { timersDue } from './timers-due.ts';

type Unit = keyof typeof durations;

interface Moving {
  readonly amount: string;
  readonly unit: Unit;
  readonly to: string;
  readonly problem: string | undefined;
  readonly dateProblem: string | undefined;
}

const fresh: Moving = {
  amount: '2',
  unit: 'days',
  to: '',
  problem: undefined,
  dateProblem: undefined,
};

const week = 7;
const jumps = [
  ['+1 hour', durations.hours],
  ['+1 day', durations.days],
  ['+1 week', week * durations.days],
] as const;

const MOVE_FORWARD = 'Move forward';
const AMOUNT = 'amount';
const NUMBER = 'number';
const UNIT = 'unit';
const MOVE = 'Move';
const GO_TO_A_DATE = 'Go to a date';
const DATE_AND_TIME = 'date and time';
const GO = 'Go';
const MOVE_TO_IT = 'Move to it';
const NEVER_WENT_OFF = 'Never went off';
const DUE_NOW = 'Due now';

function MoveForms({
  session,
  now,
}: {
  readonly session: BaseSession;
  readonly now: number;
}): ReactNode {
  const [moving, setMoving] = usePageState<Moving>('clock:move', fresh);
  const move = (
    to: { readonly by: number } | { readonly to: number },
    said: 'problem' | 'dateProblem',
  ) => {
    session
      .command({ kind: 'clock', move: to })
      // Said over what is typed by then: more may have been typed while it was awaited.
      .then((answer) => setMoving((held) => ({ ...held, [said]: refusalOf(answer) })))
      .catch((error: unknown) => setMoving((held) => ({ ...held, [said]: thrownMessage(error) })));
  };
  const moveBy = () => {
    const amount = Number(moving.amount);
    if (amount > 0) {
      move({ by: amount * durations[moving.unit] }, 'problem');
    } else {
      setMoving({ ...moving, problem: 'A number above 0' });
    }
  };
  const goTo = () => {
    const to = timeTyped(moving.to);
    if (to === undefined) {
      setMoving({ ...moving, dateProblem: 'Like 2027-01-04 09:00' });
    } else if (to < now) {
      setMoving({
        ...moving,
        dateProblem: 'That is before the current time. Time only moves forward.',
      });
    } else {
      move({ to }, 'dateProblem');
    }
  };
  return (
    <>
      <Card>
        <div className="flex flex-col gap-3 p-[13px]">
          <Heading>{MOVE_FORWARD}</Heading>
          <TextInput
            hint={NUMBER}
            keys="decimal"
            label={AMOUNT}
            onChange={(amount) => setMoving((held) => ({ ...held, amount, problem: undefined }))}
            problem={moving.problem}
            value={moving.amount}
          />
          <Labelled label={UNIT}>
            <Segmented
              choices={(Object.keys(durations) as Unit[]).map((id) => ({ id, title: id }))}
              chosen={moving.unit}
              label={UNIT}
              onChoose={(unit) => setMoving({ ...moving, unit, problem: undefined })}
            />
          </Labelled>
          <Actions>
            <Button onPress={moveBy} tone="primary">
              {MOVE}
            </Button>
            {jumps.map(([title, by]) => (
              <Button key={title} onPress={() => move({ by }, 'problem')}>
                {title}
              </Button>
            ))}
          </Actions>
        </div>
      </Card>
      <Card>
        <div className="flex flex-col gap-3 p-[13px]">
          <Heading>{GO_TO_A_DATE}</Heading>
          <TextInput
            hint={TIME_TYPED_FORM}
            label={DATE_AND_TIME}
            onChange={(to) => setMoving((held) => ({ ...held, to, dateProblem: undefined }))}
            problem={moving.dateProblem}
            value={moving.to}
          />
          <Actions>
            <Button onPress={goTo} tone="primary">
              {GO}
            </Button>
          </Actions>
        </div>
      </Card>
    </>
  );
}

function TimerRow({
  session,
  timer,
  now,
  ended,
  canMove,
}: {
  readonly session: BaseSession;
  readonly timer: TimerDue;
  readonly now: number;
  readonly ended: boolean;
  /** Whether the clock can be moved to it: now, while the run lives. */
  readonly canMove: boolean;
}): ReactNode {
  const year = yearOf(now);
  // Where and when it was made, as the record told; else where and since when it is waited for.
  const { wait } = timer;
  const made = wait && (wait.set ?? { at: wait.since, site: wait.site });
  const set = made === undefined ? '' : `set ${dayAndTime(made.at, year)}`;
  // Whether it is still ahead is read once: its words and the way to move to it never disagree.
  const ahead = timer.at - now;
  const isAhead = ahead > 0;
  const until = isAhead ? aheadWords(ahead) : DUE_NOW;
  const { of, at } = timer;
  return (
    <Item
      actions={
        canMove && isAhead ? (
          <Button onPress={() => tell(session, { kind: 'clock', move: { timer: { of, at } } })}>
            {MOVE_TO_IT}
          </Button>
        ) : undefined
      }
      badge={badgeOf(timer, ended)}
      links={
        <>
          <SiteLink session={session} site={made?.site} />
          <RanLink ran={timer.of} session={session} />
        </>
      }
      sub={[ended ? '' : until, set].filter((part) => part !== '').join(', ')}
      title={dayAndTime(timer.at, year)}
    />
  );
}

function badgeOf(timer: TimerDue, ended: boolean): ReactNode {
  if (ended) {
    return <Badge tone="off">{NEVER_WENT_OFF}</Badge>;
  }
  return timer.due ? <Badge tone="held">{DUE_HELD}</Badge> : undefined;
}

/** What stands in place of what would move the clock, while the panel shows a place gone by. */
const LOOKING_BACK = 'Looking back: this is how it stood then.';

const movingWords = (paused: boolean): string =>
  paused
    ? 'Paused: timers you move past are due, and held until you step or play.'
    : 'Moving past several timers sets them off in order, in every context.';

/** Why no timer is listed, as the run stands. */
function emptyWhy(session: BaseSession, elsewhere: number): string {
  if (isOverThere(session)) {
    return 'No timer was waiting when the program ended.';
  }
  if (elsewhere > 0) {
    return 'This context is not waiting for a time.';
  }
  return hasRan(session.there)
    ? 'What is running does not wait for a time right now.'
    : 'Nothing has run yet.';
}

export function Clock({ session }: { readonly session: BaseSession }): ReactNode {
  const { there } = session;
  const due = timersDue(there);
  const ended = isOverThere(session);
  // The clock is moved now: a place gone by shows its time and its timers, to be read.
  const past = session.looksBack;
  const now = there.clock;
  const paused = there.run?.paused === true;
  return (
    <PlacePanel
      about="It started at the real time. It moves when you move it, or by itself while playing."
      session={session}
      title="Clock"
    >
      <Card>
        <div className="flex flex-col gap-1.5 px-3.5 py-3">
          <div className="font-medium font-mono text-[26px] text-ink tracking-[-0.03em]">
            {now === undefined ? 'No time yet' : dayAndTime(now)}
          </div>
          {there.clockStarted === undefined ? null : (
            <div className="text-[13px] text-mute">{`Started ${dayAndTime(there.clockStarted)}`}</div>
          )}
        </div>
      </Card>
      {ended || past || now === undefined ? null : <MoveForms now={now} session={session} />}
      <Heading>{ended ? 'Was due' : 'Due next'}</Heading>
      <ScopedList
        empty={{ title: 'Nothing is due', why: emptyWhy(session, due.elsewhere) }}
        left={() => 'due'}
        list={due}
        session={session}
      >
        {(inside) => (
          <Card>
            <List>
              {inside.map((timer) => (
                <TimerRow
                  canMove={!(ended || past)}
                  ended={ended}
                  key={`${streamOf(timer.of)}:${timer.at}`}
                  now={now ?? 0}
                  session={session}
                  timer={timer}
                />
              ))}
            </List>
          </Card>
        )}
      </ScopedList>
      {ended ? null : <Text muted={true}>{past ? LOOKING_BACK : movingWords(paused)}</Text>}
    </PlacePanel>
  );
}
