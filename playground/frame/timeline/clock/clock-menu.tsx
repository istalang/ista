/**
 * The clock's menu, in the timeline's bar (docs/arch/playground.md, Pacing): the one place the
 * clock is moved by hand, beside the marks of the timers that wait, which move it to themselves.
 *
 * - **It moves the clock of the present,** as a press on a timer's mark does (`moveClock`).
 * - **It shuts as a move is asked,** and what refuses one is said where the page says what a press
 *   did; only a time mistyped is said beside its field, where it is put right.
 * - A dialog, not a menu: it holds a field to type a time in, which a menu's items are not.
 *
 * Rejected: the Clock panel this replaces, a list of the timers with a form over it. The timers
 * are the timeline's marks already, each at its time on the track of what waits for it.
 */

import { type ReactNode, type SyntheticEvent, useCallback, useRef } from 'react';
import { Button, Dialog } from 'react-aria-components';
import { TextInput } from '../../../kit/blocks/fields/field.tsx';
import { usePageState } from '../../../kit/page-state.ts';
import { ranWords } from '../../../kit/words/names.ts';
import { dayAndTime, TIME_TYPED, yearOf } from '../../../kit/words/times.ts';
import type { BaseSession } from '../../../view/base-session.ts';
import { useClockMenu } from '../../../view/pace/clock-menu-open.ts';
import { Control, ControlIcon } from '../../../view/pace/controls/control.tsx';
import { CardPopover } from '../../../view/page/card-popover.tsx';
import { useFramePortal } from '../../../view/page/frame-portal.ts';
import { jumps, type Move, moveClock, moveTyped, nextDue } from './clock-moves.ts';

const MOVE_THE_CLOCK = 'Move the clock';
const NEXT_DUE = 'Next due';
const GO_TO = 'Go to';
const ICON = 16;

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
  readonly onMove: (move: Move) => void;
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
    <form className="px-2.5 pt-1 pb-1.5" onSubmit={asked}>
      <TextInput
        stands="beside"
        label={GO_TO}
        onChange={(to) => setTyped({ to, problem: undefined })}
        placeholder={TIME_TYPED.form}
        problem={typed.problem}
        value={typed.to}
      />
    </form>
  );
}

export function ClockMenu({ session }: { readonly session: BaseSession }): ReactNode {
  const { now } = session;
  const { canMove, isOpen, setIsOpen } = useClockMenu(session);
  const { placed, portal } = useFramePortal();
  const button = useRef<HTMLSpanElement | null>(null);
  // One callback for every render (frame-portal.ts): the span is both where the card stands and
  // what finds its frame.
  const held = useCallback(
    (span: HTMLSpanElement | null) => {
      button.current = span;
      placed(span);
    },
    [placed],
  );
  const due = canMove ? nextDue(now) : undefined;
  const move = (to: Move) => {
    setIsOpen(false);
    moveClock(session, to);
  };
  return (
    <span className="flex flex-none" ref={held}>
      <Control
        icon="clock"
        isDisabled={!canMove}
        isExpanded={isOpen}
        onPress={() => setIsOpen(!isOpen)}
        title={MOVE_THE_CLOCK}
      />
      <CardPopover
        isOpen={isOpen}
        offset={8}
        onOpenChange={setIsOpen}
        placement="top start"
        portal={portal}
        sized="w-[270px] rounded-[10px] p-[5px]"
        triggerRef={button}
      >
        <Dialog aria-label={MOVE_THE_CLOCK} className="outline-none">
          {due === undefined ? null : (
            <>
              <Button
                className={`${item} py-1`}
                onPress={() => move({ timer: { of: due.of, at: due.at } })}
              >
                <ControlIcon icon="clock" side={ICON} />
                {/* Two lines: beside the title, a time with its year leaves a name three letters. */}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span>{NEXT_DUE}</span>
                  {/* The name gives way, never the time: when it is due is what the row is read for. */}
                  <span className="flex min-w-0 text-[12.5px] text-mute">
                    <span className="truncate">{ranWords(due.of, now)}</span>
                    <span className="flex-none">{`, ${dayAndTime(due.at, yearOf(now.clock ?? due.at))}`}</span>
                  </span>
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
      </CardPopover>
    </span>
  );
}
