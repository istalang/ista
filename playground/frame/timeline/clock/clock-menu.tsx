/**
 * The clock's menu, in the timeline's bar (docs/arch/playground.md, Pacing): the one place the
 * clock is moved by hand, beside the marks of the timers that wait, which move it to themselves.
 *
 * - **It moves the clock of the present,** whatever place the page looks at: a move is done now,
 *   so the page looks at the present again, as it does at a press on a timer's mark.
 * - **It shuts as a move is asked,** and what refuses one is said where the page says what a press
 *   did; only a time mistyped is said beside its field, where it is put right.
 * - A dialog, not a menu: it holds a field to type a time in, which a menu's items are not.
 *
 * Rejected: the Clock panel this replaces, a list of the timers with a form over it. The timers
 * are the timeline's marks already, each at its time on the track of what waits for it.
 */

import type { CommandOf } from '@istalang/ista/playground';
import { type ReactNode, type SyntheticEvent, useRef } from 'react';
import { Button, Dialog, Input, Label, Popover, TextField } from 'react-aria-components';
import { usePageState } from '../../../kit/page-state.ts';
import { ranWords } from '../../../kit/words/names.ts';
import { dayAndTime, TIME_TYPED_FORM, yearOf } from '../../../kit/words/times.ts';
import { type BaseSession, tell } from '../../../view/base-session.ts';
import { useClockMenu } from '../../../view/pace/clock-menu-open.ts';
import { Control } from '../../../view/pace/controls/control.tsx';
import { useFramePortal } from '../../../view/page/frame-portal.ts';
import { canMoveClock, jumps, moveTyped, nextDue } from './clock-moves.ts';

const MOVE_THE_CLOCK = 'Move the clock';
const NEXT_DUE = 'Next due';
const GO_TO = 'Go to';

const item =
  'flex min-h-8 w-full cursor-pointer items-center gap-[9px] rounded-md border-0 bg-transparent px-2.5 text-left text-[13px] text-ink outline-none hover:bg-hover data-[focus-visible]:bg-hover small:min-h-11';

const Apart = (): ReactNode => <hr className="my-[5px] border-0 border-line border-t" />;

interface Typed {
  readonly to: string;
  readonly problem: string | undefined;
}

const nothingTyped: Typed = { to: '', problem: undefined };

/** The time to go to, typed: Enter asks for it, and what is wrong with it is said under it. */
function GoTo({
  now,
  onMove,
}: {
  readonly now: number;
  readonly onMove: (move: CommandOf<'clock'>['move']) => void;
}): ReactNode {
  const [typed, setTyped] = usePageState('clock:goTo', nothingTyped);
  const asked = (event: SyntheticEvent) => {
    event.preventDefault();
    const read = moveTyped(typed.to, now);
    if ('problem' in read) {
      setTyped({ ...typed, problem: read.problem });
    } else {
      setTyped(nothingTyped);
      onMove(read.move);
    }
  };
  return (
    <form onSubmit={asked}>
      <TextField
        className="flex flex-wrap items-center gap-x-[9px] px-2.5 pt-1 pb-1.5 text-[13px] text-ink"
        isInvalid={typed.problem !== undefined}
        onChange={(to) => setTyped({ to, problem: undefined })}
        value={typed.to}
      >
        <Label>{GO_TO}</Label>
        <Input
          className="h-7 min-w-0 flex-1 rounded-md border border-line2 bg-bg px-2 font-mono text-[12px] text-ink small:h-11"
          enterKeyHint="go"
          placeholder={TIME_TYPED_FORM}
          type="text"
        />
        {typed.problem === undefined ? null : (
          <div className="basis-full pt-1 text-[12.5px] text-err">{typed.problem}</div>
        )}
      </TextField>
    </form>
  );
}

export function ClockMenu({ session }: { readonly session: BaseSession }): ReactNode {
  const { now } = session;
  const { isOpen, setIsOpen } = useClockMenu(session);
  const { placed, portal } = useFramePortal();
  const button = useRef<HTMLSpanElement | null>(null);
  const canMove = canMoveClock(now);
  const due = canMove ? nextDue(now) : undefined;
  const move = (to: CommandOf<'clock'>['move']) => {
    setIsOpen(false);
    session.look(undefined);
    tell(session, { kind: 'clock', move: to });
  };
  return (
    <span
      className="flex flex-none"
      ref={(span) => {
        button.current = span;
        placed(span);
      }}
    >
      <Control
        icon="clock"
        isDisabled={!canMove}
        isExpanded={isOpen && canMove}
        onPress={() => setIsOpen(!isOpen)}
        title={MOVE_THE_CLOCK}
      />
      <Popover
        className="w-[270px] rounded-[10px] border border-line2 bg-card p-[5px] shadow-[0_14px_40px_oklch(0.1_0.01_250/0.5)]"
        isOpen={isOpen && canMove}
        offset={8}
        onOpenChange={setIsOpen}
        placement="top start"
        triggerRef={button}
        {...portal}
      >
        <Dialog aria-label={MOVE_THE_CLOCK} className="outline-none">
          {due === undefined ? null : (
            <>
              <Button className={item} onPress={() => move({ timer: { of: due.of, at: due.at } })}>
                {NEXT_DUE}
                <span className="ml-auto text-[12.5px] text-mute">
                  {`${ranWords(due.of, now)}, ${dayAndTime(due.at, yearOf(now.clock ?? due.at))}`}
                </span>
              </Button>
              <Apart />
            </>
          )}
          {jumps.map(([title, by]) => (
            <Button className={item} key={title} onPress={() => move(by)}>
              {title}
            </Button>
          ))}
          <Apart />
          <GoTo now={now.clock ?? 0} onMove={move} />
        </Dialog>
      </Popover>
    </span>
  );
}
