/**
 * Where the explorer stands (explorer.tsx), and the button before the tabs that opens and closes
 * it (explorer-open.ts): beside the code, resized by its edge, or drawn over it.
 */

import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { Edge } from '../../layout/edge.tsx';
import { Sized } from '../../layout/sized.tsx';

const KEYS = '⌘B';
const LABEL = 'Files';

/** What opens and closes the explorer. */
export function ExplorerToggle({
  isOpen,
  onPress,
}: {
  readonly isOpen: boolean;
  readonly onPress: () => void;
}): ReactNode {
  return (
    <Button
      aria-label={`${LABEL} (${KEYS})`}
      aria-pressed={isOpen}
      className={`mx-1 grid size-7 flex-none cursor-pointer place-items-center rounded-md border-0 bg-transparent hover:bg-hover small:size-11 ${isOpen ? 'text-ink' : 'text-mute'}`}
      onPress={onPress}
    >
      <svg
        aria-hidden="true"
        fill="none"
        height="16"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.2"
        viewBox="0 0 16 16"
        width="16"
      >
        <path d="M5 1.8h5l3 3v6.700H5zM10 1.800v3h3M5 4.500H3v9.700h7v-2.700" />
      </svg>
    </Button>
  );
}

/** The explorer's place: `children` beside the code, or drawn over it. */
export function ExplorerPlace({
  isDrawer,
  onLeave,
  children,
}: {
  readonly isDrawer: boolean;
  /** The drawer is left: Escape, or a press beside it. */
  readonly onLeave: () => void;
  readonly children: ReactNode;
}): ReactNode {
  if (isDrawer) {
    return (
      <>
        <button
          aria-label="Close the files"
          className="absolute inset-0 z-5 border-0 bg-[oklch(0.1_0.01_250/0.5)]"
          onClick={onLeave}
          type="button"
        />
        <section
          aria-label={LABEL}
          className="absolute inset-y-0 left-0 z-6 flex w-[min(300px,84%)] flex-col border-line2 border-r bg-pane"
          onKeyDown={({ key }) => {
            if (key === 'Escape') {
              onLeave();
            }
          }}
        >
          {children}
        </section>
      </>
    );
  }
  return (
    <Sized
      className="relative flex min-w-[140px] max-w-[40%] flex-[0_1_auto] flex-col border-line border-r bg-pane"
      label={LABEL}
      part="explorer"
      unset="w-[220px]"
    >
      {children}
      <Edge part="explorer" />
    </Sized>
  );
}
