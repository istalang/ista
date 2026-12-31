/**
 * What the timeline shows, in one button of its bar and the card it opens (the canvas, Timeline
 * filter): the paths whose code is stepped into and drawn, as a tree to tick, and under them
 * whether what returned is left out.
 *
 * - **The button says what is shown,** by the top items with anything ticked, so the choice is
 *   read without opening it.
 * - **The card opens upwards,** its right edge on the button's: the bar is the frame's bottom.
 * - A dialog, not a menu: its items stay to be ticked one after another, and a tree's arrows are
 *   buttons of their own beside them.
 * - The arrows and the tick are the page's own (kit's `Fold` and `Tick`); the button's three
 *   lines are the canvas's, the page having none for it.
 *
 * Rejected: the two switches this replaces, Step into libraries and Hide returned, side by side
 * in the bar. Stepping into a library and seeing its lanes were two things to keep alike by hand,
 * and all libraries were one.
 */

import type { PathsShown } from '@istalang/ista/playground';
import { type ReactNode, useCallback, useRef } from 'react';
import { Button, CheckboxButton, CheckboxField, Dialog } from 'react-aria-components';
import { Tick } from '../../../kit/blocks/badge.tsx';
import { Icon } from '../../../kit/blocks/icon.tsx';
import { usePageState } from '../../../kit/page-state.ts';
import type { BaseSession } from '../../../view/base-session.ts';
import { CardPopover } from '../../../view/page/card-popover.tsx';
import { useFramePortal } from '../../../view/page/frame-portal.ts';
import { hideReturnedKey } from '../../../view/ran.ts';
import { modulesOf, type PathRow, pathRows, pressed, topsShown } from './path-tree.ts';
import { usePathsKept } from './paths-kept.ts';

const SHOW = 'Show on the timeline';
const HIDE = 'Hide returned';
const NOTHING = 'Nothing';
const YOURS = '(your code)';
/** Three lines, each shorter: what is let through. */
const lines = 'M2.5 4.5h11M4.5 8h7M6.5 11.5h3';
const indent = 18;
const OPENS = '▾';

const row = 'flex h-[30px] items-center rounded-md hover:bg-hover small:h-11';
const ticked =
  'flex h-full min-w-0 flex-1 cursor-pointer items-center gap-[9px] text-ink data-[focus-visible]:underline';
const arrow =
  'grid h-full w-6 flex-none cursor-pointer place-items-center border-0 bg-transparent p-0 text-mute outline-none hover:text-ink data-[focus-visible]:text-ink';

/** A box to tick with its words, in a row of the card: ticked, not, or for a part. */
function Ticked({
  on,
  onChange,
  size,
  children,
}: {
  readonly on: boolean | 'part';
  readonly onChange: (isOn: boolean) => void;
  readonly size: string;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <CheckboxField
      className="flex h-full min-w-0 flex-1"
      isIndeterminate={on === 'part'}
      isSelected={on === true}
      onChange={onChange}
    >
      <CheckboxButton className={`${ticked} ${size}`}>
        <Tick on={on} />
        {children}
      </CheckboxButton>
    </CheckboxField>
  );
}

function Path({
  path,
  onTick,
  onFold,
}: {
  readonly path: PathRow;
  readonly onTick: () => void;
  readonly onFold: () => void;
}): ReactNode {
  const { name, depth, isOpen, isOwn } = path;
  const on = path.ticked === 'none' ? false : path.ticked === 'all' || 'part';
  return (
    <div className={row} style={{ paddingLeft: depth * indent }}>
      {isOpen === undefined ? (
        <span className="w-6 flex-none" />
      ) : (
        <Button
          aria-expanded={isOpen}
          aria-label={`${isOpen ? 'Close' : 'Open'} ${name}`}
          className={arrow}
          onPress={onFold}
        >
          <span aria-hidden="true">{isOpen ? OPENS : '▸'}</span>
        </Button>
      )}
      <Ticked on={on} onChange={onTick} size="font-mono text-[12.5px]">
        <span className="min-w-0 truncate">
          {name}
          {isOwn ? <span className="text-mute">{` ${YOURS}`}</span> : null}
        </span>
      </Ticked>
    </div>
  );
}

function HideReturned(): ReactNode {
  const [on, setOn] = usePageState<boolean>(hideReturnedKey, false);
  return (
    <div className={row}>
      <span className="w-6 flex-none" />
      <Ticked on={on} onChange={setOn} size="text-[13px]">
        {HIDE}
      </Ticked>
    </div>
  );
}

/** The button's words for `paths` over the modules of `session`'s build. */
const shownWords = (session: Pick<BaseSession, 'now'>, paths: PathsShown): string =>
  topsShown(modulesOf(session.now.build), paths).join(', ') || NOTHING;

export function PathsFilter({ session }: { readonly session: BaseSession }): ReactNode {
  const [paths, setPaths] = usePathsKept();
  const [isOpen, setIsOpen] = usePageState<boolean>('timeline:filter', false);
  const [opened, setOpened] = usePageState<readonly string[]>('timeline:filter-opened', []);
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
  const modules = modulesOf(session.now.build);
  const fold = (path: string) =>
    setOpened((now) => (now.includes(path) ? now.filter((each) => each !== path) : [...now, path]));
  return (
    <span className="flex min-w-0 flex-none" ref={held}>
      <Button
        aria-expanded={isOpen}
        className={`flex h-7 min-w-0 cursor-pointer items-center gap-[7px] rounded-md border-0 px-2 font-mono text-[12.5px] outline-none hover:bg-hover hover:text-ink data-[focus-visible]:bg-hover small:h-11 ${isOpen ? 'bg-hover text-ink' : 'bg-transparent text-text'}`}
        onPress={() => setIsOpen(!isOpen)}
      >
        <Icon path={lines} />
        <span className="sr-only">{`${SHOW}: `}</span>
        <span className="min-w-0 truncate">{shownWords(session, paths)}</span>
        <span aria-hidden="true" className="text-mute">
          {OPENS}
        </span>
      </Button>
      <CardPopover
        isOpen={isOpen}
        offset={6}
        onOpenChange={setIsOpen}
        placement="top end"
        portal={portal}
        sized="w-[260px] rounded-[10px]"
        triggerRef={button}
      >
        <Dialog aria-label={SHOW} className="outline-none">
          {/* Its own scroll: a program reads the whole std, and the card stays in the frame. */}
          <div className="max-h-[min(380px,50cqh)] overflow-y-auto p-[5px]">
            {pathRows(modules, paths, opened).map((each) => (
              <Path
                key={each.path}
                onFold={() => fold(each.path)}
                onTick={() => setPaths((now) => pressed(now, each))}
                path={each}
              />
            ))}
          </div>
          <div className="flex-none border-line border-t p-[5px]">
            <HideReturned />
          </div>
        </Dialog>
      </CardPopover>
    </span>
  );
}
