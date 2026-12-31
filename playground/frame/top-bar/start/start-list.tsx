/**
 * The arrow joined to the top button, and the list it opens (the canvas, Run menu): the functions
 * a person may start beside `main`, each with its inputs as it declares them. A press on one asks
 * for its dialog (start-dialog.tsx); nothing starts from the list itself.
 *
 * - **A menu of the page's one widget library,** drawn inside the frame: Escape and a press
 *   outside shut it, and the arrow keys walk it.
 * - **Dimmed where nothing can start** (top-action.ts, `startsAnother`), and where `main` is all
 *   the program has: an arrow that opens an empty list says nothing.
 * - **Where the program has no `main` it stands alone, and says what it opens:** a bare arrow
 *   beside nothing would not.
 */

import type { ReactNode } from 'react';
import { Menu, MenuItem, MenuTrigger } from 'react-aria-components';
import { Button, type ButtonTone } from '../../../kit/blocks/button.tsx';
import { Icon } from '../../../kit/blocks/icon.tsx';
import { usePageState } from '../../../kit/page-state.ts';
import type { BaseSession } from '../../../view/base-session.ts';
import { CardPopover } from '../../../view/page/card-popover.tsx';
import { useFramePortal } from '../../../view/page/frame-portal.ts';
import { START_A_FUNCTION, signature, startAskedKey, startsListed } from './starts.ts';

const OPENS = 'M4 6.5l4 4 4-4';

const choice =
  'flex min-h-[34px] cursor-pointer items-center rounded-md px-2.5 font-mono text-[12.5px] text-ink outline-none data-[focused]:bg-hover data-[hovered]:bg-hover small:min-h-11';

export function StartList({
  session,
  tone,
  canStart,
  isAlone,
}: {
  readonly session: BaseSession;
  /** The arrow's own tone: the button's, but beside Stop, where it is plain. */
  readonly tone: ButtonTone;
  /** Whether anything can start now (top-action.ts). */
  readonly canStart: boolean;
  /** Whether no button stands before it. */
  readonly isAlone: boolean;
}): ReactNode {
  const build = session.build?.taken;
  const [, setAsked] = usePageState<string | undefined>(startAskedKey, undefined);
  const { placed, portal } = useFramePortal();
  const starts = build === undefined ? [] : startsListed(build);
  const types = build?.interface.types.read ?? {};
  const isDimmed = !canStart || starts.length === 0;
  return (
    <span className="flex flex-none" ref={placed}>
      <MenuTrigger>
        {isAlone ? (
          <Button isDisabled={isDimmed} tone={tone}>
            {START_A_FUNCTION}
            <Icon path={OPENS} size={14} />
          </Button>
        ) : (
          <Button isDisabled={isDimmed} label={START_A_FUNCTION} part="arrow" tone={tone}>
            <Icon path={OPENS} size={14} />
          </Button>
        )}
        <CardPopover
          offset={6}
          placement="bottom end"
          portal={portal}
          sized="w-[300px] rounded-[10px] p-[5px] small:w-[min(300px,86cqw)]"
        >
          <Menu
            aria-label={START_A_FUNCTION}
            className="outline-none"
            onAction={(key) => setAsked(String(key))}
          >
            {starts.map((start) => (
              <MenuItem className={choice} id={start.key} key={start.key} textValue={start.name}>
                <span className="flex-none">{start.name}</span>
                <span className="min-w-0 truncate text-mute">{signature(start, types)}</span>
              </MenuItem>
            ))}
          </Menu>
        </CardPopover>
      </MenuTrigger>
    </span>
  );
}
