/**
 * Clock (docs/work/playground/design.md §2.3): the program's time, which a person moves forward,
 * by an amount or to a date, and the timers waiting for it.
 *
 * - **Time only moves forward,** and the session moves it: the panel sends where to, and says a
 *   refusal beside the field.
 * - **Playing, due timers go off by themselves;** paused, the ones moved past are due and held
 *   until a step lets each through, which the panel says under the list.
 * - Times are typed and shown in UTC, as the program's clock has them.
 */

import { streamOf } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Input, Label, TextField } from 'react-aria-components';
import { Badge } from '../../kit/blocks/badge.tsx';
import { Button } from '../../kit/blocks/button.tsx';
import {
  Actions,
  Blocks,
  Card,
  Empty,
  Heading,
  PanelHead,
  Text,
} from '../../kit/blocks/layout.tsx';
import { Item, List } from '../../kit/blocks/list.tsx';
import { Segmented } from '../../kit/blocks/segmented.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { dayAndTime, durations, untilWords, yearOf } from '../../kit/words/times.ts';
import { type BaseSession, tell } from '../../view/base-session.ts';
import { hasRan } from '../../view/ran.ts';
import { endedWords, isEnded } from '../../view/run.ts';
import type { TimerDue } from '../../view/timers.ts';
import { Elsewhere, RanLink, SiteLink } from '../shared/links.tsx';
import { mayHaveMoved } from '../shared/sites.ts';
import { timeTyped } from './time-typed.ts';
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
const MOVE = 'Move';
const GO_TO_A_DATE = 'Go to a date';
const DATE_AND_TIME = 'date and time';
const DATE_FORM = 'yyyy-mm-dd hh:mm, UTC';
const GO = 'Go';
const MOVE_TO_IT = 'Move to it';
const NEVER_WENT_OFF = 'Never went off';
const DUE_HELD = 'Due, held';

const field = 'grid gap-[5px] text-[13px] text-ink';
const input =
  'min-h-[34px] w-full rounded-[7px] border border-line2 bg-bg px-2.5 py-1.5 font-mono text-[13px] text-ink small:min-h-11';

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
      .send({ kind: 'clock', move: to })
      .then((answer) =>
        setMoving({ ...moving, [said]: answer.kind === 'refused' ? answer.why : undefined }),
      )
      .catch((error: unknown) => setMoving({ ...moving, [said]: String(error) }));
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
          <TextField
            className={field}
            isInvalid={moving.problem !== undefined}
            onChange={(amount) => setMoving({ ...moving, amount, problem: undefined })}
            value={moving.amount}
          >
            <Label>{AMOUNT}</Label>
            <Input className={input} inputMode="decimal" type="text" />
            {moving.problem === undefined ? null : <div className="text-err">{moving.problem}</div>}
          </TextField>
          <div>
            <Segmented
              choices={(Object.keys(durations) as Unit[]).map((id) => ({ id, title: id }))}
              chosen={moving.unit}
              label="unit"
              onChoose={(unit) => setMoving({ ...moving, unit, problem: undefined })}
            />
          </div>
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
          <TextField
            className={field}
            isInvalid={moving.dateProblem !== undefined}
            onChange={(to) => setMoving({ ...moving, to, dateProblem: undefined })}
            value={moving.to}
          >
            <Label>
              {DATE_AND_TIME}
              <small className="ml-1.5 font-mono text-mute text-xs">{DATE_FORM}</small>
            </Label>
            <Input className={input} type="text" />
            {moving.dateProblem === undefined ? null : (
              <div className="text-err">{moving.dateProblem}</div>
            )}
          </TextField>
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
}: {
  readonly session: BaseSession;
  readonly timer: TimerDue;
  readonly now: number;
  readonly ended: boolean;
}): ReactNode {
  const year = yearOf(now);
  const set = timer.wait === undefined ? '' : `set ${dayAndTime(timer.wait.since, year)}`;
  const until = ended ? '' : untilWords(timer.at - now);
  const canMove = !ended && timer.at > now;
  const { of, at } = timer;
  return (
    <Item
      actions={
        canMove ? (
          <Button onPress={() => tell(session, { kind: 'clock', move: { timer: { of, at } } })}>
            {MOVE_TO_IT}
          </Button>
        ) : undefined
      }
      badge={badgeOf(timer, ended)}
      links={
        <>
          <SiteLink session={session} site={timer.wait?.site} />
          <RanLink ran={timer.of} session={session} />
        </>
      }
      sub={[until, set].filter((part) => part !== '').join(', ')}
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

/** Why no timer is listed, as the run stands. */
function emptyWhy({ viewed }: BaseSession, elsewhere: number): string {
  if (isEnded(viewed)) {
    return 'No timer was waiting when the program ended.';
  }
  if (elsewhere > 0) {
    return 'This context is not waiting for a time.';
  }
  return hasRan(viewed)
    ? 'What is running does not wait for a time right now.'
    : 'Nothing has run yet.';
}

export function Clock({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed } = session;
  const { inside, elsewhere } = timersDue(viewed);
  const ended = isEnded(viewed);
  const now = viewed.clock;
  const paused = viewed.run?.paused === true;
  return (
    <>
      <PanelHead
        about="It started at the real time. It moves when you move it, or by itself while playing."
        ended={endedWords(viewed)}
        moved={mayHaveMoved(viewed)}
        title="Clock"
      />
      <div className="min-h-0 flex-1 overflow-auto">
        <Blocks>
          <div className="font-medium font-mono text-[26px] text-ink tracking-[-0.03em]">
            {now === undefined ? 'No time yet' : `${dayAndTime(now)} UTC`}
          </div>
          {ended || now === undefined ? null : <MoveForms now={now} session={session} />}
          <Heading>{ended ? 'Was due' : 'Due next'}</Heading>
          {inside.length === 0 ? (
            <Empty title="Nothing is due" why={emptyWhy(session, elsewhere)} />
          ) : (
            <Card>
              <List>
                {inside.map((timer) => (
                  <TimerRow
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
          <Elsewhere count={elsewhere} session={session} what="due" />
          {ended ? null : (
            <Text muted={true}>
              {paused
                ? 'Paused: timers you move past are due, and held until you press Forward.'
                : 'Moving past several timers sets them off in order, in every context.'}
            </Text>
          )}
        </Blocks>
      </div>
    </>
  );
}
